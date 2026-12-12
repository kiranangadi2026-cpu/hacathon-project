import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import config from "../config/config.js";
import foodModel from "../models/food.model.js";
import orderModel from "../models/order.model.js";
import conversationModel from "../models/conversation.model.js";
import chatMessageModel from "../models/chatMessage.model.js";
import userModel from "../models/user.model.js";
import { markDueOrdersDelivered } from "../services/orderDelivery.service.js";
import {
  emitConversationEvent,
  emitSellerEvent,
  emitUserEvent,
} from "../services/realtime.service.js";
import {
  notifyOrderDelivered,
  notifySellerOrderCancelled,
  notifySellerOrderPlaced,
  notifyUserOrderAccepted,
} from "../services/notification.service.js";

const DELIVERY_WINDOW_MS = 5 * 60 * 1000;

function getRazorpayClient() {
  if (!config.RAZORPAY_KEY_ID || !config.RAZORPAY_KEY_SECRET) {
    return null;
  }

  return new Razorpay({
    key_id: config.RAZORPAY_KEY_ID,
    key_secret: config.RAZORPAY_KEY_SECRET,
  });
}

function isValidPaymentSignature(orderId, paymentId, signature) {
  const expected = createHmac("sha256", config.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest();

  let received;
  try {
    received = Buffer.from(signature, "hex");
  } catch {
    return false;
  }

  return received.length === expected.length && timingSafeEqual(received, expected);
}

function getPublicOrder(order) {
  return {
    _id: order._id,
    food: order.food,
    conversation: order.conversation,
    foodName: order.foodName,
    foodVideo: order.foodVideo,
    deliveryAddress: order.deliveryAddress,
    deliveryLocation: order.deliveryLocation,
    amount: order.amount,
    baseAmount: order.baseAmount,
    additionalAmount: order.additionalAmount,
    currency: order.currency,
    status: order.status,
    createdAt: order.createdAt,
    placedAt: order.placedAt,
    acceptedAt: order.acceptedAt,
    deliveryDueAt: order.deliveryDueAt,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
  };
}

function publishOrderUpdate(order) {
  const payload = { order: getPublicOrder(order) };
  emitUserEvent(order.user, "order:updated", payload);
  if (order.seller) {
    emitSellerEvent(order.seller, "order:updated", payload);
  }
  if (order.conversation) {
    emitConversationEvent(order.conversation, "order:updated", payload);
  }
}

async function synchronizePaidConversation(order) {
  if (!order.conversation) {
    return;
  }

  const conversation = await conversationModel.findById(order.conversation);
  if (!conversation) {
    return;
  }

  const statusMessage =
    "Payment complete. Waiting for the restaurant to accept.";
  if (
    conversation.status !== "ordered" ||
    conversation.activeOrder?.toString() !== order._id.toString()
  ) {
    conversation.status = "ordered";
    conversation.activeOrder = order._id;
    conversation.lastMessage = statusMessage;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    const alreadyNotified = await chatMessageModel.exists({
      conversation: conversation._id,
      sender: order.user,
      type: "order",
      text: statusMessage,
    });
    if (!alreadyNotified) {
      const message = await chatMessageModel.create({
        conversation: conversation._id,
        sender: order.user,
        senderRole: "user",
        senderName: conversation.userName,
        type: "order",
        text: statusMessage,
        totalAmount: order.amount,
      });
      emitConversationEvent(conversation._id, "chat:message", message.toObject());
    }

    const conversationPayload = { conversation: conversation.toObject() };
    emitUserEvent(conversation.user, "conversation:updated", conversationPayload);
    emitSellerEvent(conversation.seller, "conversation:updated", conversationPayload);
  }
}

async function initiateRefund(order) {
  const credentials = Buffer.from(
    `${config.RAZORPAY_KEY_ID}:${config.RAZORPAY_KEY_SECRET}`,
  ).toString("base64");
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${order.razorpayPaymentId}/refund`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/json",
        "X-Refund-Idempotency": order._id.toString(),
      },
      body: JSON.stringify({
        amount: order.amount,
        speed: "normal",
        receipt: order._id.toString(),
      }),
    },
  );
  const refund = await response.json();

  if (!response.ok || !refund.id) {
    throw new Error("Razorpay did not create the refund");
  }

  return refund;
}

export async function createOrder(req, res) {
  const { foodId } = req.body ?? {};

  if (!mongoose.isValidObjectId(foodId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid food ID",
    });
  }

  const razorpay = getRazorpayClient();
  if (!razorpay) {
    return res.status(503).json({
      success: false,
      message: "Razorpay is not configured on the server",
    });
  }

  try {
    const [food, user] = await Promise.all([
      foodModel.findById(foodId).lean(),
      userModel
        .findById(req.user.id)
        .select("name email mobilenumber address location"),
    ]);

    if (!food) {
      return res.status(404).json({
        success: false,
        message: "Food not found",
      });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.address || !user.location) {
      return res.status(409).json({
        success: false,
        message: "Add a delivery location to your account before ordering",
      });
    }

    const price = Number(food.price);
    const amount = Math.round(price * 100);

    if (
      !Number.isFinite(price) ||
      amount < 100 ||
      !Number.isSafeInteger(amount)
    ) {
      return res.status(400).json({
        success: false,
        message: "This food must have a valid price of at least ₹1",
      });
    }

    const localOrderId = new mongoose.Types.ObjectId();
    const razorpayOrder = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: localOrderId.toString(),
    });

    await orderModel.create({
      _id: localOrderId,
      user: user._id,
      seller: food.owner,
      food: food._id,
      foodName: food.name,
      foodVideo: food.video,
      deliveryAddress: user.address,
      deliveryLocation: user.location,
      amount,
      baseAmount: amount,
      additionalAmount: 0,
      currency: "INR",
      razorpayOrderId: razorpayOrder.id,
      status: "payment_pending",
    });

    return res.status(201).json({
      success: true,
      orderId: localOrderId,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId: config.RAZORPAY_KEY_ID,
      prefill: {
        name: user.name,
        email: user.email,
        contact: user.mobilenumber,
      },
    });
  } catch {
    return res.status(502).json({
      success: false,
      message: "Unable to create a Razorpay order",
    });
  }
}

export async function createConversationOrder(req, res) {
  const { conversationId } = req.body ?? {};
  if (!mongoose.isValidObjectId(conversationId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid conversation ID",
    });
  }

  const razorpay = getRazorpayClient();
  if (!razorpay) {
    return res.status(503).json({
      success: false,
      message: "Razorpay is not configured on the server",
    });
  }

  try {
    const user = await userModel
      .findById(req.user.id)
      .select("name email mobilenumber address location");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.address || !user.location) {
      return res.status(409).json({
        success: false,
        message: "Add a delivery location to your account before ordering",
      });
    }

    const existingConversation = await conversationModel.findOne({
      _id: conversationId,
      user: user._id,
      status: "checkout_pending",
    });
    if (existingConversation?.activeOrder) {
      const existingOrder = await orderModel.findOne({
        _id: existingConversation.activeOrder,
        user: user._id,
        status: "payment_pending",
      });
      if (existingOrder) {
        return res.status(200).json({
          success: true,
          orderId: existingOrder._id,
          razorpayOrderId: existingOrder.razorpayOrderId,
          amount: existingOrder.amount,
          currency: existingOrder.currency,
          keyId: config.RAZORPAY_KEY_ID,
          prefill: {
            name: user.name,
            email: user.email,
            contact: user.mobilenumber,
          },
        });
      }
    }

    const conversation = await conversationModel.findOneAndUpdate(
      {
        _id: conversationId,
        user: user._id,
        status: "quoted",
        "quote.additionalAmount": { $gte: 0 },
      },
      { $set: { status: "checkout_pending" } },
      { new: true },
    );
    if (!conversation) {
      return res.status(409).json({
        success: false,
        message: "The restaurant must provide a current quote before checkout",
      });
    }

    const amount = conversation.baseAmount + conversation.quote.additionalAmount;
    if (!Number.isSafeInteger(amount) || amount < 100) {
      conversation.status = "quoted";
      await conversation.save();
      return res.status(400).json({
        success: false,
        message: "The quoted price is invalid",
      });
    }

    const localOrderId = new mongoose.Types.ObjectId();
    try {
      const razorpayOrder = await razorpay.orders.create({
        amount,
        currency: "INR",
        receipt: localOrderId.toString(),
      });

      await orderModel.create({
        _id: localOrderId,
        user: user._id,
        seller: conversation.seller,
        conversation: conversation._id,
        food: conversation.food,
        foodName: conversation.foodName,
        foodVideo: conversation.foodVideo,
        deliveryAddress: user.address,
        deliveryLocation: user.location,
        amount,
        baseAmount: conversation.baseAmount,
        additionalAmount: conversation.quote.additionalAmount,
        currency: "INR",
        razorpayOrderId: razorpayOrder.id,
        status: "payment_pending",
      });

      conversation.activeOrder = localOrderId;
      await conversation.save();

      return res.status(201).json({
        success: true,
        orderId: localOrderId,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: config.RAZORPAY_KEY_ID,
        prefill: {
          name: user.name,
          email: user.email,
          contact: user.mobilenumber,
        },
      });
    } catch (error) {
      conversation.status = "quoted";
      await conversation.save();
      throw error;
    }
  } catch (error) {
    console.error("Unable to create a quoted Razorpay order:", error);
    return res.status(502).json({
      success: false,
      message: "Unable to create a Razorpay order for this quote",
    });
  }
}

export async function verifyOrderPayment(req, res) {
  const { orderId } = req.params;
  const {
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    razorpay_signature: razorpaySignature,
  } = req.body ?? {};

  if (!mongoose.isValidObjectId(orderId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid order ID",
    });
  }

  if (
    typeof razorpayOrderId !== "string" ||
    typeof razorpayPaymentId !== "string" ||
    typeof razorpaySignature !== "string"
  ) {
    return res.status(400).json({
      success: false,
      message: "Payment verification data is incomplete",
    });
  }

  if (!config.RAZORPAY_KEY_SECRET) {
    return res.status(503).json({
      success: false,
      message: "Razorpay is not configured on the server",
    });
  }

  try {
    const order = await orderModel.findOne({
      _id: orderId,
      user: req.user.id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (
      ["placed", "accepted"].includes(order.status) &&
      order.razorpayPaymentId === razorpayPaymentId
    ) {
      await synchronizePaidConversation(order);
      await notifySellerOrderPlaced(order);
      publishOrderUpdate(order);
      return res.status(200).json({
        success: true,
        order: getPublicOrder(order),
      });
    }

    if (order.status !== "payment_pending") {
      return res.status(409).json({
        success: false,
        message: "This order cannot be verified",
      });
    }

    if (
      razorpayOrderId !== order.razorpayOrderId ||
      !isValidPaymentSignature(
        order.razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment signature is invalid",
      });
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return res.status(503).json({
        success: false,
        message: "Razorpay is not configured on the server",
      });
    }

    let payment = await razorpay.payments.fetch(razorpayPaymentId);

    if (
      payment.order_id !== order.razorpayOrderId ||
      payment.amount !== order.amount ||
      payment.currency !== order.currency
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment details do not match this order",
      });
    }

    if (payment.status === "authorized") {
      payment = await razorpay.payments.capture(
        razorpayPaymentId,
        order.amount,
        order.currency,
      );
    }

    if (payment.status !== "captured") {
      return res.status(409).json({
        success: false,
        message: "The payment has not been captured",
      });
    }

    const placedAt = new Date();
    order.razorpayPaymentId = razorpayPaymentId;
    order.status = "placed";
    order.placedAt = placedAt;
    order.deliveryDueAt = undefined;
    await order.save();

    await synchronizePaidConversation(order);
    await notifySellerOrderPlaced(order);
    publishOrderUpdate(order);

    return res.status(200).json({
      success: true,
      order: getPublicOrder(order),
    });
  } catch {
    return res.status(502).json({
      success: false,
      message: "Unable to verify or capture the payment",
    });
  }
}

export async function getUserOrders(req, res) {
  try {
    await markDueOrdersDelivered();
    const orders = await orderModel
      .find({
        user: req.user.id,
        status: {
          $in: ["placed", "accepted", "cancelling", "cancelled", "delivered"],
        },
      })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      orders: orders.map(getPublicOrder),
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve orders",
    });
  }
}

export async function getSellerOrders(req, res) {
  try {
    await markDueOrdersDelivered();
    const orders = await orderModel
      .find({
        seller: req.user.id,
        status: { $in: ["placed", "accepted", "cancelling", "cancelled", "delivered"] },
      })
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      orders: orders.map((order) => ({
        ...getPublicOrder(order),
        userName: order.user?.name || "",
      })),
    });
  } catch (error) {
    console.error("Unable to retrieve seller orders:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve seller orders",
    });
  }
}

export async function acceptSellerOrder(req, res) {
  const { orderId } = req.params;
  if (!mongoose.isValidObjectId(orderId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid order ID",
    });
  }

  const acceptedAt = new Date();
  try {
    const order = await orderModel.findOneAndUpdate(
      {
        _id: orderId,
        seller: req.user.id,
        status: "placed",
        $or: [{ deliveryDueAt: { $exists: false } }, { deliveryDueAt: null }],
      },
      {
        $set: {
          status: "accepted",
          acceptedAt,
          deliveryDueAt: new Date(acceptedAt.getTime() + DELIVERY_WINDOW_MS),
        },
      },
      { new: true },
    );

    if (!order) {
      const exists = await orderModel.exists({
        _id: orderId,
        seller: req.user.id,
      });
      return res.status(exists ? 409 : 404).json({
        success: false,
        message: exists
          ? "This order is no longer waiting for acceptance"
          : "Order not found",
      });
    }

    publishOrderUpdate(order);
    await notifyUserOrderAccepted(order);

    return res.status(200).json({
      success: true,
      order: getPublicOrder(order),
    });
  } catch (error) {
    console.error("Unable to accept seller order:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to accept this order",
    });
  }
}

export async function cancelOrder(req, res) {
  const { orderId } = req.params;

  if (!mongoose.isValidObjectId(orderId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid order ID",
    });
  }

  const now = new Date();

  try {
    const existingOrder = await orderModel.findOne({
      _id: orderId,
      user: req.user.id,
    });

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (
      ["placed", "accepted"].includes(existingOrder.status) &&
      existingOrder.deliveryDueAt &&
      existingOrder.deliveryDueAt <= now
    ) {
      existingOrder.status = "delivered";
      existingOrder.deliveredAt = now;
      await existingOrder.save();
      publishOrderUpdate(existingOrder);
      await notifyOrderDelivered(existingOrder);
      return res.status(409).json({
        success: false,
        message: "The cancellation window has ended",
      });
    }

    if (!["placed", "accepted"].includes(existingOrder.status)) {
      return res.status(409).json({
        success: false,
        message: "This order can no longer be cancelled",
      });
    }

    const cancellableStatus = existingOrder.status;
    const cancellationQuery = {
      _id: orderId,
      user: req.user.id,
      status: cancellableStatus,
    };
    if (cancellableStatus === "accepted" || existingOrder.deliveryDueAt) {
      cancellationQuery.deliveryDueAt = { $gt: now };
    }

    const order = await orderModel.findOneAndUpdate(
      cancellationQuery,
      { $set: { status: "cancelling" } },
      { new: true },
    );

    if (!order) {
      return res.status(409).json({
        success: false,
        message: "This order can no longer be cancelled",
      });
    }
    publishOrderUpdate(order);

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      await orderModel.updateOne(
        { _id: order._id, status: "cancelling" },
        { $set: { status: cancellableStatus } },
      );
      order.status = cancellableStatus;
      publishOrderUpdate(order);
      return res.status(503).json({
        success: false,
        message: "Razorpay is not configured on the server",
      });
    }

    try {
      const refund = await initiateRefund(order);

      order.status = "cancelled";
      order.cancelledAt = now;
      order.razorpayRefundId = refund.id;
      await order.save();

      publishOrderUpdate(order);
      await notifySellerOrderCancelled(order);

      return res.status(200).json({
        success: true,
        message: "Order cancelled successfully. A refund has been initiated.",
        order: getPublicOrder(order),
      });
    } catch (error) {
      console.error("Unable to initiate order refund:", error);
      await orderModel.updateOne(
        { _id: order._id, status: "cancelling" },
        { $set: { status: cancellableStatus } },
      );
      order.status = cancellableStatus;
      publishOrderUpdate(order);
      return res.status(502).json({
        success: false,
        message: "Unable to initiate the refund; the order was not cancelled",
      });
    }
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to cancel order",
    });
  }
}

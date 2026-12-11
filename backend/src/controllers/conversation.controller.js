import mongoose from "mongoose";
import chatMessageModel from "../models/chatMessage.model.js";
import conversationModel from "../models/conversation.model.js";
import foodModel from "../models/food.model.js";
import sellerModel from "../models/seller.model.js";
import userModel from "../models/user.model.js";
import orderModel from "../models/order.model.js";
import { createAndEmitNotification } from "../services/notification.service.js";
import {
  emitConversationEvent,
  emitSellerEvent,
  emitUserEvent,
} from "../services/realtime.service.js";

const activeConversationStatuses = ["open", "quoted", "checkout_pending"];

function getMemberFilter(conversationId, identity) {
  if (identity.role === "user") {
    return { _id: conversationId, user: identity.id };
  }
  if (identity.role === "seller") {
    return { _id: conversationId, seller: identity.id };
  }
  return null;
}

function getConversationPreview(conversation) {
  return {
    _id: conversation._id,
    foodName: conversation.foodName,
    foodVideo: conversation.foodVideo,
    userName: conversation.userName,
    sellerName: conversation.sellerName,
    status: conversation.status,
    lastMessage: conversation.lastMessage,
    lastMessageAt: conversation.lastMessageAt,
    quote: conversation.quote,
    activeOrder: conversation.activeOrder,
  };
}

export async function startConversation(req, res) {
  if (req.user?.role !== "user") {
    return res.status(403).json({
      success: false,
      message: "User authentication required",
    });
  }

  const { foodId } = req.body ?? {};
  if (!mongoose.isValidObjectId(foodId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid food ID",
    });
  }

  try {
    const food = await foodModel.findById(foodId).lean();
    if (!food) {
      return res.status(404).json({
        success: false,
        message: "Food not found",
      });
    }

    const [user, seller] = await Promise.all([
      userModel.findById(req.user.id).select("name"),
      sellerModel.findById(food.owner).select("name restaurantname"),
    ]);

    if (!user || !seller) {
      return res.status(404).json({
        success: false,
        message: "User or restaurant not found",
      });
    }

    const price = Number(food.price);
    const baseAmount = Math.round(price * 100);
    if (!Number.isFinite(price) || !Number.isSafeInteger(baseAmount) || baseAmount < 100) {
      return res.status(400).json({
        success: false,
        message: "This food must have a valid price of at least ₹1",
      });
    }

    let conversation = await conversationModel.findOne({
      user: user._id,
      food: food._id,
      status: { $in: activeConversationStatuses },
    });

    if (!conversation) {
      conversation = await conversationModel.create({
        user: user._id,
        seller: seller._id,
        food: food._id,
        foodName: food.name,
        foodVideo: food.video,
        userName: user.name,
        sellerName: seller.restaurantname || seller.name,
        baseAmount,
      });
    }

    return res.status(200).json({
      success: true,
      conversation: conversation.toObject(),
      messages: await chatMessageModel
        .find({ conversation: conversation._id })
        .sort({ createdAt: 1 })
        .lean(),
    });
  } catch (error) {
    console.error("Unable to start food conversation:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to start this conversation",
    });
  }
}

export async function getMyConversations(req, res) {
  if (!["user", "seller"].includes(req.user?.role)) {
    return res.status(403).json({
      success: false,
      message: "User or seller authentication required",
    });
  }

  try {
    const field = req.user.role === "user" ? "user" : "seller";
    const conversations = await conversationModel
      .find({ [field]: req.user.id })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      conversations,
    });
  } catch (error) {
    console.error("Unable to retrieve conversations:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve conversations",
    });
  }
}

export async function getConversation(req, res) {
  const { conversationId } = req.params;
  if (!mongoose.isValidObjectId(conversationId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid conversation ID",
    });
  }

  const filter = getMemberFilter(conversationId, req.user);
  if (!filter) {
    return res.status(403).json({
      success: false,
      message: "User or seller authentication required",
    });
  }

  try {
    const conversation = await conversationModel.findOne(filter).lean();
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const [messages, order] = await Promise.all([
      chatMessageModel
        .find({ conversation: conversation._id })
        .sort({ createdAt: 1 })
        .lean(),
      conversation.activeOrder
        ? orderModel
            .findById(conversation.activeOrder)
            .select(
              "_id amount baseAmount additionalAmount currency status placedAt acceptedAt deliveryDueAt cancelledAt deliveredAt",
            )
            .lean()
        : null,
    ]);

    return res.status(200).json({
      success: true,
      conversation,
      messages,
      order,
    });
  } catch (error) {
    console.error("Unable to retrieve conversation:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve conversation",
    });
  }
}

export async function createMessage(req, res) {
  const { conversationId } = req.params;
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

  if (!mongoose.isValidObjectId(conversationId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid conversation ID",
    });
  }

  if (!text || text.length > 1000) {
    return res.status(400).json({
      success: false,
      message: "Message must be between 1 and 1000 characters",
    });
  }

  const filter = getMemberFilter(conversationId, req.user);
  if (!filter) {
    return res.status(403).json({
      success: false,
      message: "User or seller authentication required",
    });
  }

  try {
    const conversation = await conversationModel.findOne(filter);
    if (!conversation || conversation.status === "closed") {
      return res.status(404).json({
        success: false,
        message: "Conversation not found or closed",
      });
    }

    const senderName =
      req.user.role === "user" ? conversation.userName : conversation.sellerName;
    const message = await chatMessageModel.create({
      conversation: conversation._id,
      sender: req.user.id,
      senderRole: req.user.role,
      senderName,
      text,
    });

    conversation.lastMessage = text;
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();

    const payload = {
      conversation: getConversationPreview(conversation),
    };
    emitConversationEvent(conversation._id, "chat:message", message.toObject());
    emitUserEvent(conversation.user, "conversation:updated", payload);
    emitSellerEvent(conversation.seller, "conversation:updated", payload);
    await createAndEmitNotification({
      eventKey: `message:${message._id}`,
      recipientId: req.user.role === "user" ? conversation.seller : conversation.user,
      recipientRole: req.user.role === "user" ? "seller" : "user",
      type: "message",
      title: `New message from ${senderName}`.slice(0, 120),
      body: `${conversation.foodName}: ${text}`.slice(0, 500),
      targetType: "conversation",
      targetId: conversation._id,
      conversationId: conversation._id,
    });

    return res.status(201).json({
      success: true,
      message: message.toObject(),
    });
  } catch (error) {
    console.error("Unable to send chat message:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to send this message",
    });
  }
}

export async function updateConversationQuote(req, res) {
  if (req.user?.role !== "seller") {
    return res.status(403).json({
      success: false,
      message: "Seller authentication required",
    });
  }

  const { conversationId } = req.params;
  const { additionalAmount: amountInRupees, note: rawNote } = req.body ?? {};
  const note = typeof rawNote === "string" ? rawNote.trim() : "";
  const amount = Number(amountInRupees);
  const additionalAmount = Math.round(amount * 100);

  if (!mongoose.isValidObjectId(conversationId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid conversation ID",
    });
  }

  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    !Number.isSafeInteger(additionalAmount) ||
    note.length > 1000
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid additional price and an optional note up to 1000 characters",
    });
  }

  try {
    const currentConversation = await conversationModel
      .findOne({
        _id: conversationId,
        seller: req.user.id,
        status: { $in: ["open", "quoted"] },
      })
      .select("baseAmount");
    if (!currentConversation) {
      return res.status(404).json({
        success: false,
        message: "This conversation cannot be quoted",
      });
    }

    if (!Number.isSafeInteger(currentConversation.baseAmount + additionalAmount)) {
      return res.status(400).json({
        success: false,
        message: "The quoted price is too large",
      });
    }

    const updatedAt = new Date();
    const quoteNote = note || "The restaurant updated the price for your request.";
    const conversation = await conversationModel.findOneAndUpdate(
      {
        _id: conversationId,
        seller: req.user.id,
        status: { $in: ["open", "quoted"] },
      },
      {
        $set: {
          status: "quoted",
          quote: { additionalAmount, note: quoteNote, updatedAt },
          lastMessage: quoteNote,
          lastMessageAt: updatedAt,
        },
      },
      { new: true, runValidators: true },
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "This conversation cannot be quoted",
      });
    }

    const totalAmount = conversation.baseAmount + additionalAmount;
    const message = await chatMessageModel.create({
      conversation: conversation._id,
      sender: req.user.id,
      senderRole: "seller",
      senderName: conversation.sellerName,
      type: "quote",
      text: quoteNote,
      additionalAmount,
      totalAmount,
    });

    const payload = {
      conversation: getConversationPreview(conversation),
    };
    emitConversationEvent(conversation._id, "chat:message", message.toObject());
    emitUserEvent(conversation.user, "conversation:updated", payload);
    emitSellerEvent(conversation.seller, "conversation:updated", payload);
    await createAndEmitNotification({
      eventKey: `quote:${message._id}`,
      recipientId: conversation.user,
      recipientRole: "user",
      type: "quote",
      title: "The restaurant sent you a quote",
      body: `${conversation.foodName}: ${quoteNote} Total ₹${(totalAmount / 100).toFixed(2)}`.slice(0, 500),
      targetType: "conversation",
      targetId: conversation._id,
      conversationId: conversation._id,
    });

    return res.status(200).json({
      success: true,
      conversation: conversation.toObject(),
      message: message.toObject(),
    });
  } catch (error) {
    console.error("Unable to update conversation quote:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update the quote",
    });
  }
}

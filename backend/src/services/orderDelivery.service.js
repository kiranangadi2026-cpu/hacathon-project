import orderModel from "../models/order.model.js";
import {
  emitSellerEvent,
  emitUserEvent,
} from "./realtime.service.js";
import { notifyOrderDelivered } from "./notification.service.js";

export async function markDueOrdersDelivered() {
  const now = new Date();

  const dueOrders = await orderModel.find({
    deliveryDueAt: { $lte: now },
    status: { $in: ["placed", "accepted"] },
  });

  for (const order of dueOrders) {
    const updatedOrder = await orderModel.findOneAndUpdate(
      {
        _id: order._id,
        status: order.status,
        deliveryDueAt: { $lte: now },
      },
      { $set: { status: "delivered", deliveredAt: now } },
      { new: true },
    );
    if (!updatedOrder) {
      continue;
    }

    const payload = {
      order: {
        _id: updatedOrder._id,
        foodName: updatedOrder.foodName,
        foodVideo: updatedOrder.foodVideo,
        amount: updatedOrder.amount,
        baseAmount: updatedOrder.baseAmount,
        additionalAmount: updatedOrder.additionalAmount,
        currency: updatedOrder.currency,
        status: updatedOrder.status,
        placedAt: updatedOrder.placedAt,
        acceptedAt: updatedOrder.acceptedAt,
        deliveryDueAt: updatedOrder.deliveryDueAt,
        deliveredAt: updatedOrder.deliveredAt,
        cancelledAt: updatedOrder.cancelledAt,
      },
    };
    emitUserEvent(updatedOrder.user, "order:updated", payload);
    emitSellerEvent(updatedOrder.seller, "order:updated", payload);
    await notifyOrderDelivered(updatedOrder);
  }
}

export function startOrderDeliveryScheduler() {
  const timer = setInterval(() => {
    markDueOrdersDelivered().catch((error) => {
      console.error("Unable to update delivered order statuses:", error);
    });
  }, 5000);

  timer.unref();
}

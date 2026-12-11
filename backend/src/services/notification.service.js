import notificationModel from "../models/notification.model.js";
import { emitSellerEvent, emitUserEvent } from "./realtime.service.js";

export async function createAndEmitNotification(notificationData) {
  try {
    const result = await notificationModel.updateOne(
      { eventKey: notificationData.eventKey },
      { $setOnInsert: notificationData },
      { upsert: true },
    );
    const notification = await notificationModel
      .findOne({ eventKey: notificationData.eventKey })
      .lean();

    if (!notification) {
      throw new Error("Notification could not be retrieved after saving");
    }

    if (result.upsertedCount > 0) {
      if (notification.recipientRole === "seller") {
        emitSellerEvent(
          notification.recipientId,
          "notification:new",
          notification,
        );
      } else {
        emitUserEvent(
          notification.recipientId,
          "notification:new",
          notification,
        );
      }
    }
    return notification;
  } catch (error) {
    console.error("Unable to persist or send notification:", error);
    return null;
  }
}

export async function notifySellerOrderPlaced(order) {
  if (!order.seller) return null;
  return createAndEmitNotification({
    eventKey: `order:${order._id}:placed:seller`,
    recipientId: order.seller,
    recipientRole: "seller",
    type: "order",
    title: "New confirmed order",
    body: `${order.foodName} • ₹${(order.amount / 100).toFixed(2)}`.slice(0, 500),
    targetType: "order",
    targetId: order._id,
    conversationId: order.conversation,
  });
}

export async function notifyUserOrderAccepted(order) {
  return createAndEmitNotification({
    eventKey: `order:${order._id}:accepted:user`,
    recipientId: order.user,
    recipientRole: "user",
    type: "status",
    title: "Restaurant accepted your order",
    body: `${order.foodName} is being prepared.`.slice(0, 500),
    targetType: "order",
    targetId: order._id,
    conversationId: order.conversation,
  });
}

export async function notifySellerOrderCancelled(order) {
  if (!order.seller) return null;
  return createAndEmitNotification({
    eventKey: `order:${order._id}:cancelled:seller`,
    recipientId: order.seller,
    recipientRole: "seller",
    type: "status",
    title: "Customer cancelled an order",
    body: `${order.foodName} order was cancelled.`.slice(0, 500),
    targetType: "order",
    targetId: order._id,
    conversationId: order.conversation,
  });
}

export async function notifyOrderDelivered(order) {
  return Promise.all([
    createAndEmitNotification({
      eventKey: `order:${order._id}:delivered:user`,
      recipientId: order.user,
      recipientRole: "user",
      type: "status",
      title: "Your order was delivered",
      body: `${order.foodName} has been delivered.`.slice(0, 500),
      targetType: "order",
      targetId: order._id,
      conversationId: order.conversation,
    }),
    ...(order.seller
      ? [
          createAndEmitNotification({
            eventKey: `order:${order._id}:delivered:seller`,
            recipientId: order.seller,
            recipientRole: "seller",
            type: "status",
            title: "Order marked delivered",
            body: `${order.foodName} order was marked delivered.`.slice(0, 500),
            targetType: "order",
            targetId: order._id,
            conversationId: order.conversation,
          }),
        ]
      : []),
  ]);
}

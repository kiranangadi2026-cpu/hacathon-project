import mongoose from "mongoose";
import notificationModel from "../models/notification.model.js";
import {
  emitSellerEvent,
  emitUserEvent,
} from "../services/realtime.service.js";

function getRecipient(req) {
  if (!["user", "seller"].includes(req.user?.role)) {
    return null;
  }
  return {
    recipientId: req.user.id,
    recipientRole: req.user.role,
  };
}

export async function getNotifications(req, res) {
  const recipient = getRecipient(req);
  if (!recipient) {
    return res.status(403).json({
      success: false,
      message: "User or seller authentication required",
    });
  }

  try {
    const filter = recipient;
    const [notifications, unreadCount] = await Promise.all([
      notificationModel
        .find(filter)
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      notificationModel.countDocuments({
        ...filter,
        readAt: { $exists: false },
      }),
    ]);

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (error) {
    console.error("Unable to retrieve notifications:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve notifications",
    });
  }
}

export async function markNotificationRead(req, res) {
  const recipient = getRecipient(req);
  if (!recipient) {
    return res.status(403).json({
      success: false,
      message: "User or seller authentication required",
    });
  }

  const { notificationId } = req.params;
  if (!mongoose.isValidObjectId(notificationId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid notification ID",
    });
  }

  try {
    const notification = await notificationModel.findOneAndUpdate(
      { _id: notificationId, ...recipient },
      { $set: { readAt: new Date() } },
      { new: true },
    );
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    const eventData = { notificationId: notification._id };
    if (recipient.recipientRole === "seller") {
      emitSellerEvent(
        recipient.recipientId,
        "notification:read",
        eventData,
      );
    } else {
      emitUserEvent(
        recipient.recipientId,
        "notification:read",
        eventData,
      );
    }

    return res.status(200).json({
      success: true,
      notification,
    });
  } catch (error) {
    console.error("Unable to mark notification as read:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update notification",
    });
  }
}

export async function markAllNotificationsRead(req, res) {
  const recipient = getRecipient(req);
  if (!recipient) {
    return res.status(403).json({
      success: false,
      message: "User or seller authentication required",
    });
  }

  try {
    await notificationModel.updateMany(
      { ...recipient, readAt: { $exists: false } },
      { $set: { readAt: new Date() } },
    );

    const eventData = { readAt: new Date() };
    if (recipient.recipientRole === "seller") {
      emitSellerEvent(
        recipient.recipientId,
        "notification:read-all",
        eventData,
      );
    } else {
      emitUserEvent(
        recipient.recipientId,
        "notification:read-all",
        eventData,
      );
    }

    return res.status(200).json({
      success: true,
    });
  } catch (error) {
    console.error("Unable to mark all notifications as read:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update notifications",
    });
  }
}

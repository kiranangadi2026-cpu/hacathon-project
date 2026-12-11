import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    eventKey: { type: String, required: true, unique: true },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    recipientRole: {
      type: String,
      enum: ["user", "seller"],
      required: true,
    },
    type: {
      type: String,
      enum: ["message", "quote", "order", "status"],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 500 },
    targetType: {
      type: String,
      enum: ["conversation", "order"],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
    },
    readAt: Date,
  },
  { timestamps: true },
);

notificationSchema.index({ recipientId: 1, recipientRole: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, recipientRole: 1, readAt: 1 });

const notificationModel = mongoose.model("Notification", notificationSchema);
export default notificationModel;

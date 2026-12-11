import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    senderRole: {
      type: String,
      enum: ["user", "seller"],
      required: true,
    },
    senderName: { type: String, required: true },
    type: {
      type: String,
      enum: ["text", "quote", "order"],
      default: "text",
    },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    additionalAmount: { type: Number, min: 0 },
    totalAmount: { type: Number, min: 1 },
  },
  { timestamps: true },
);

chatMessageSchema.index({ conversation: 1, createdAt: 1 });

const chatMessageModel = mongoose.model("ChatMessage", chatMessageSchema);
export default chatMessageModel;

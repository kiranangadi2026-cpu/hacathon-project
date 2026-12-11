import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "seller",
      required: true,
    },
    food: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Food",
      required: true,
    },
    foodName: { type: String, required: true },
    foodVideo: { type: String, required: true },
    userName: { type: String, required: true },
    sellerName: { type: String, required: true },
    baseAmount: { type: Number, required: true, min: 1 },
    quote: {
      additionalAmount: { type: Number, min: 0 },
      note: { type: String, trim: true, maxlength: 1000 },
      updatedAt: Date,
    },
    status: {
      type: String,
      enum: ["open", "quoted", "checkout_pending", "ordered", "closed"],
      default: "open",
      required: true,
    },
    activeOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
    },
    lastMessage: { type: String, default: "" },
    lastMessageAt: Date,
  },
  { timestamps: true },
);

conversationSchema.index({ user: 1, food: 1, status: 1 });
conversationSchema.index({ seller: 1, lastMessageAt: -1 });

const conversationModel = mongoose.model("Conversation", conversationSchema);
export default conversationModel;

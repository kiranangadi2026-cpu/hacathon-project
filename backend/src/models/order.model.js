import mongoose from "mongoose";

const locationSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "seller",
    },
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
    },
    food: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Food",
      required: true,
    },
    foodName: {
      type: String,
      required: true,
    },
    foodVideo: {
      type: String,
      required: true,
    },
    deliveryAddress: {
      type: String,
      maxlength: 500,
    },
    deliveryLocation: {
      type: locationSchema,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    baseAmount: {
      type: Number,
      min: 1,
    },
    additionalAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      default: "INR",
      required: true,
    },
    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
    },
    razorpayPaymentId: String,
    razorpayRefundId: String,
    status: {
      type: String,
      enum: [
        "payment_pending",
        "placed",
        "accepted",
        "cancelling",
        "cancelled",
        "delivered",
      ],
      default: "payment_pending",
      required: true,
    },
    placedAt: Date,
    acceptedAt: Date,
    deliveryDueAt: Date,
    deliveredAt: Date,
    cancelledAt: Date,
  },
  { timestamps: true },
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, deliveryDueAt: 1 });

const orderModel = mongoose.model("Order", orderSchema);
export default orderModel;

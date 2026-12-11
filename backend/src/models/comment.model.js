import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
  {
    food: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Food",
      required: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    authorRole: {
      type: String,
      enum: ["user", "seller"],
      required: true,
    },
    authorName: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxLength: 1000,
    },
  },
  { timestamps: true },
);

commentSchema.index({ food: 1, createdAt: 1 });

const commentModel = mongoose.model("Comment", commentSchema);
export default commentModel;

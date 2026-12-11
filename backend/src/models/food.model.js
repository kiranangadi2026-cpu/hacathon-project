import mongoose from "mongoose";

const foodSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        video: {
            type: String,
            required: true,
        },
        description: {
            type: String,
            trim: true,
        },
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "seller",
            required: true,
        },
        price: {
            type: String,
            required: true,
        },
    },
    { timestamps: true },
);

const foodModel = mongoose.model("Food", foodSchema);
export default foodModel;
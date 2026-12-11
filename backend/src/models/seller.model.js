import mongoose from "mongoose";

const locationSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false },
);

const sellerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      minLength: [3, "Minimum length should be 3"],
      maxLength: [30, "Maximum length should be 30"],
    },
    email: {
      type: String,
      required: true,
      minLength: [4, "Invalid email format"],
    },
    password: {
      type: String,
      required: true,
      minLength: [6, "Password length should be 6"],
    },
    mobilenumber: {
      type: String,
      required: true,
    },
    restaurantname: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      required: true,
      maxLength: [500, "character must be less than 500"],
    },
    location: {
      type: locationSchema,
      required: true,
    },
    refreshtoken: {
      type: String,
    },
  },
  { timestamps: true },
);

const sellerModel = mongoose.model("seller", sellerSchema);
export default sellerModel;

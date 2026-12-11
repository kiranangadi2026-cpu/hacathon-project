import mongoose from "mongoose";

const locationSchema = new mongoose.Schema(
    {
        lat: { type: Number, required: true, min: -90, max: 90 },
        lng: { type: Number, required: true, min: -180, max: 180 },
    },
    { _id: false },
);

const userSchema = new mongoose.Schema({
    name:{
        type:String,
        required:true,
        minLength:[3, "Minimum length should be 3"],
        maxLength:[30, "Maximum length should be 30"]
    },
    email:{
        type:String,
        required:true,
        minLength:[4, "Invalid email format"],
    },
    password:{
        type:String,
        required:true,
        minLength:[6, "Password length should be 6"]
    },
    mobilenumber:{
        type:String,
        required:true,
    },
    address:{
        type:String,
        required:true,
        maxlength:500,
    },
    location:{
        type:locationSchema,
        required:true,
    },
    likedFoods: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Food",
    }],
    savedFoods: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Food",
    }],
    refreshtoken:{
        type:String
    }
}, {timestamps:true})

const userModel = mongoose.model("user", userSchema);
export default userModel;
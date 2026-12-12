import foodModel from "../models/food.model.js";
import sellerModel from "../models/seller.model.js";
import userModel from "../models/user.model.js";
import commentModel from "../models/comment.model.js";
import { uploadVideo } from "../services/storage.services.js";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";

export async function createFood(req, res) {
    const { name, description, price } = req.body;
    const numericPrice = Number(price);

    try {
        const seller = await sellerModel.findById(req.user.id);

        if (!seller) {
            return res.status(404).json({
                success: false,
                message: "Seller not found",
            });
        }

        const uploadResult = await uploadVideo({
            file: req.file.buffer,
            fileName: randomUUID(),
        });

        if (!uploadResult.url) {
            throw new Error("Video storage did not return a URL");
        }

        const food = await foodModel.create({
            name: name.trim(),
            video: uploadResult.url,
            description: description?.trim(),
            owner: seller._id,
            price: String(numericPrice),
        });

        return res.status(201).json({
            success: true,
            message: "Food created successfully",
            food: {
                _id: food._id,
                name: food.name,
                video: food.video,
                description: food.description,
                price: food.price,
                owner: food.owner,
            },
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to create food",
        });
    }
}

export async function getAllFood(req, res) {
    try {
        const foods = await foodModel.find().sort({ createdAt: -1 }).lean();

        return res.status(200).json({
            success: true,
            foods,
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve food",
        });
    }
}

export async function getFoodById(req, res) {
    const { foodId } = req.params;

    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid food ID",
        });
    }

    try {
        const food = await foodModel
            .findById(foodId)
            .select("_id name video description price owner")
            .lean();

        if (!food) {
            return res.status(404).json({
                success: false,
                message: "Food not found",
            });
        }

        return res.status(200).json({
            success: true,
            food,
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve food",
        });
    }
}

export async function getSellerFoods(req, res) {
    try {
        const foods = await foodModel
            .find({ owner: req.user.id })
            .sort({ createdAt: -1 })
            .lean();

        const foodIds = foods.map((food) => food._id);
        if (foodIds.length === 0) {
            return res.status(200).json({
                success: true,
                foods,
            });
        }

        const [commentCounts, likeCounts, saveCounts] = await Promise.all([
            commentModel.aggregate([
                { $match: { food: { $in: foodIds } } },
                { $group: { _id: "$food", count: { $sum: 1 } } },
            ]),
            userModel.aggregate([
                { $match: { likedFoods: { $in: foodIds } } },
                { $unwind: "$likedFoods" },
                { $match: { likedFoods: { $in: foodIds } } },
                { $group: { _id: "$likedFoods", count: { $sum: 1 } } },
            ]),
            userModel.aggregate([
                { $match: { savedFoods: { $in: foodIds } } },
                { $unwind: "$savedFoods" },
                { $match: { savedFoods: { $in: foodIds } } },
                { $group: { _id: "$savedFoods", count: { $sum: 1 } } },
            ]),
        ]);
        const countByFoodId = (counts) =>
            new Map(counts.map((entry) => [String(entry._id), entry.count]));
        const commentsByFoodId = countByFoodId(commentCounts);
        const likesByFoodId = countByFoodId(likeCounts);
        const savesByFoodId = countByFoodId(saveCounts);
        const foodsWithEngagement = foods.map((food) => ({
            ...food,
            commentsCount: commentsByFoodId.get(String(food._id)) || 0,
            likesCount: likesByFoodId.get(String(food._id)) || 0,
            savesCount: savesByFoodId.get(String(food._id)) || 0,
        }));

        return res.status(200).json({
            success: true,
            foods: foodsWithEngagement,
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve seller food",
        });
    }
}

export async function updateSellerFood(req, res) {
    const { foodId } = req.params;
    const { name, description, price } = req.body ?? {};

    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid food ID",
        });
    }

    const numericPrice = Number(price);
    if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 100 ||
        typeof description !== "string" ||
        description.trim().length > 500 ||
        !Number.isFinite(numericPrice) ||
        numericPrice < 1
    ) {
        return res.status(400).json({
            success: false,
            message: "Enter a valid name, description, and price of at least ₹1",
        });
    }

    try {
        const food = await foodModel.findOneAndUpdate(
            { _id: foodId, owner: req.user.id },
            {
                $set: {
                    name: name.trim(),
                    description: description.trim(),
                    price: String(numericPrice),
                },
            },
            { new: true, runValidators: true },
        ).lean();

        if (!food) {
            return res.status(404).json({
                success: false,
                message: "Food not found",
            });
        }

        return res.status(200).json({
            success: true,
            food,
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to update food",
        });
    }
}

export async function getSellerFoodById(req, res) {
    const { foodId } = req.params;

    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid food ID",
        });
    }

    try {
        const food = await foodModel.findOne({
            _id: foodId,
            owner: req.user.id,
        }).lean();

        if (!food) {
            return res.status(404).json({
                success: false,
                message: "Food not found",
            });
        }

        return res.status(200).json({
            success: true,
            food,
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve food",
        });
    }
}

export async function getFoodsBySeller(req, res) {
    const { sellerId } = req.params;

    if (!mongoose.isValidObjectId(sellerId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid seller ID",
        });
    }

    try {
        const sellerExists = await sellerModel.exists({ _id: sellerId });

        if (!sellerExists) {
            return res.status(404).json({
                success: false,
                message: "Seller not found",
            });
        }

        const foods = await foodModel
            .find({ owner: sellerId })
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            foods,
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve seller food",
        });
    }
}

export async function deleteFood(req, res) {
    const { foodId } = req.params;

    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid food ID",
        });
    }

    try {
        const food = await foodModel.findOneAndDelete({
            _id: foodId,
            owner: req.user.id,
        });

        if (!food) {
            return res.status(404).json({
                success: false,
                message: "Food not found",
            });
        }

        await commentModel.deleteMany({ food: foodId });

        return res.status(200).json({
            success: true,
            message: "Food deleted successfully",
            foodId: food._id,
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to delete food",
        });
    }
}

async function updateFoodReaction(req, res, field) {
    const { foodId } = req.params;
    const { active } = req.body;

    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid food ID",
        });
    }

    if (typeof active !== "boolean") {
        return res.status(400).json({
            success: false,
            message: "Reaction state must be a boolean",
        });
    }

    try {
        const foodExists = await foodModel.exists({ _id: foodId });
        if (!foodExists) {
            return res.status(404).json({
                success: false,
                message: "Food not found",
            });
        }

        const update = active
            ? { $addToSet: { [field]: foodId } }
            : { $pull: { [field]: foodId } };
        const user = await userModel.findByIdAndUpdate(req.user.id, update, {
            new: true,
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            active,
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to update food reaction",
        });
    }
}

export async function updateFoodLike(req, res) {
    return updateFoodReaction(req, res, "likedFoods");
}

export async function updateFoodSave(req, res) {
    return updateFoodReaction(req, res, "savedFoods");
}

export async function getFoodComments(req, res) {
    const { foodId } = req.params;

    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid food ID",
        });
    }

    try {
        const foodExists = await foodModel.exists({ _id: foodId });
        if (!foodExists) {
            return res.status(404).json({
                success: false,
                message: "Food not found",
            });
        }

        const comments = await commentModel
            .find({ food: foodId })
            .sort({ createdAt: 1 })
            .lean();

        return res.status(200).json({
            success: true,
            comments,
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve comments",
        });
    }
}

export async function createFoodComment(req, res) {
    const { foodId } = req.params;
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

    if (!mongoose.isValidObjectId(foodId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid food ID",
        });
    }

    if (!text || text.length > 1000) {
        return res.status(400).json({
            success: false,
            message: "Comment must be between 1 and 1000 characters",
        });
    }

    if (!["user", "seller"].includes(req.user?.role)) {
        return res.status(403).json({
            success: false,
            message: "User or seller authentication required",
        });
    }

    try {
        const [foodExists, author] = await Promise.all([
            foodModel.exists({ _id: foodId }),
            req.user.role === "user"
                ? userModel.findById(req.user.id).select("name")
                : sellerModel.findById(req.user.id).select("name restaurantname"),
        ]);

        if (!foodExists) {
            return res.status(404).json({
                success: false,
                message: "Food not found",
            });
        }

        if (!author) {
            return res.status(404).json({
                success: false,
                message: "Comment author not found",
            });
        }

        const comment = await commentModel.create({
            food: foodId,
            author: req.user.id,
            authorRole: req.user.role,
            authorName:
                req.user.role === "seller"
                    ? author.restaurantname || author.name
                    : author.name,
            text,
        });

        return res.status(201).json({
            success: true,
            comment: comment.toObject(),
        });
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to post comment",
        });
    }
}
import { Router } from "express";
import multer from "multer";
import { createFood, createFoodComment, deleteFood, getAllFood, getFoodById, getFoodComments, getFoodsBySeller, getSellerFoodById, getSellerFoods, updateFoodLike, updateFoodSave, updateSellerFood } from "../controllers/food.controller.js";
import { authenticate, authenticateSeller, authenticateUser } from "../middlewares/auth.middleware.js";
import { handleUploadError } from "../errors/food.errors.js";
import { foodValidator } from "../validators/food.validator.js";

const router = Router();
const upload = multer({
    storage: multer.memoryStorage()
});

//food routes
router.post("/create-food", authenticateSeller, upload.single("video"), handleUploadError, foodValidator, createFood);
router.delete("/delete-food/:foodId", authenticateSeller, deleteFood);
router.get("/my-food", authenticateSeller, getSellerFoods);
router.put("/my-food/:foodId", authenticateSeller, updateSellerFood);
router.get("/my-food/:foodId", authenticateSeller, getSellerFoodById);
router.get("/by-seller/:sellerId", getFoodsBySeller);
router.get("/by-id/:foodId", getFoodById);
router.get("/get-allFood", getAllFood);
router.put("/:foodId/like", authenticateUser, updateFoodLike);
router.put("/:foodId/save", authenticateUser, updateFoodSave);
router.get("/:foodId/comments", getFoodComments);
router.post("/:foodId/comments", authenticate, createFoodComment);

export default router;

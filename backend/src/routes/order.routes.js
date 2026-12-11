import { Router } from "express";
import {
  cancelOrder,
  acceptSellerOrder,
  createOrder,
  createConversationOrder,
  getSellerOrders,
  getUserOrders,
  verifyOrderPayment,
} from "../controllers/order.controller.js";
import {
  authenticateSeller,
  authenticateUser,
} from "../middlewares/auth.middleware.js";

const router = Router();

router.post("/", authenticateUser, createOrder);
router.post("/from-conversation", authenticateUser, createConversationOrder);
router.get("/", authenticateUser, getUserOrders);
router.get("/seller", authenticateSeller, getSellerOrders);
router.post("/seller/:orderId/accept", authenticateSeller, acceptSellerOrder);
router.post("/:orderId/verify-payment", authenticateUser, verifyOrderPayment);
router.post("/:orderId/cancel", authenticateUser, cancelOrder);

export default router;

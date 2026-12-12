import express from "express";
import authRoutes from "../routes/auth.routes.js";
import foodRoutes from "../routes/food.routes.js";
import orderRoutes from "../routes/order.routes.js";
import conversationRoutes from "../routes/conversation.routes.js";
import notificationRoutes from "../routes/notification.routes.js";
import aiRoutes from "../routes/ai.routes.js";
import cookieParser from "cookie-parser";
import cors from "cors"

const app = express();

app.use(cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
    credentials: true
}));

app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/food", foodRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/ai", aiRoutes);

export default app;
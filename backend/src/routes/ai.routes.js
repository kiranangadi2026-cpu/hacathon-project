import { Router } from "express";
import { chatWithAssistant } from "../controllers/ai.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";

const router = Router();

router.post("/chat", authenticate, chatWithAssistant);

export default router;

import { Router } from "express";
import {
  createMessage,
  getConversation,
  getMyConversations,
  startConversation,
  updateConversationQuote,
} from "../controllers/conversation.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(authenticate);
router.get("/mine", getMyConversations);
router.post("/", startConversation);
router.get("/:conversationId", getConversation);
router.post("/:conversationId/messages", createMessage);
router.post("/:conversationId/quote", updateConversationQuote);

export default router;

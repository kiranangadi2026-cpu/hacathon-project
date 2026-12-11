import { Server } from "socket.io";
import conversationModel from "../models/conversation.model.js";
import { verifyAccessToken } from "../utils/auth.utils.js";

let io;

export function initializeRealtime(server) {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== "string" || !token) {
      next(new Error("Authentication required"));
      return;
    }

    try {
      socket.data.identity = verifyAccessToken(token);
      next();
    } catch {
      next(new Error("Invalid or expired access token"));
    }
  });

  io.on("connection", (socket) => {
    const { id, role } = socket.data.identity;
    if (["user", "seller"].includes(role) && id) {
      socket.join(`${role}:${id}`);
    }

    socket.on("conversation:join", async (conversationId, acknowledge) => {
      const respond = typeof acknowledge === "function" ? acknowledge : () => {};
      if (typeof conversationId !== "string") {
        respond({ success: false, message: "Invalid conversation ID" });
        return;
      }

      try {
        const filter = { _id: conversationId };
        if (role === "user") filter.user = id;
        else if (role === "seller") filter.seller = id;
        else {
          respond({ success: false, message: "Access denied" });
          return;
        }

        const conversation = await conversationModel.exists(filter);
        if (!conversation) {
          respond({ success: false, message: "Conversation not found" });
          return;
        }

        socket.join(`conversation:${conversationId}`);
        respond({ success: true });
      } catch (error) {
        console.error("Unable to join conversation room:", error);
        respond({ success: false, message: "Unable to join conversation" });
      }
    });
  });

  return io;
}

export function emitConversationEvent(conversationId, event, payload) {
  if (!io) {
    console.error("Realtime server is unavailable; conversation event was not sent");
    return;
  }
  io.to(`conversation:${conversationId}`).emit(event, payload);
}

export function emitUserEvent(userId, event, payload) {
  if (!io) {
    console.error("Realtime server is unavailable; user event was not sent");
    return;
  }
  io.to(`user:${userId}`).emit(event, payload);
}

export function emitSellerEvent(sellerId, event, payload) {
  if (!io) {
    console.error("Realtime server is unavailable; seller event was not sent");
    return;
  }
  io.to(`seller:${sellerId}`).emit(event, payload);
}

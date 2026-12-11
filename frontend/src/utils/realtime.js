import { io } from "socket.io-client";

export function createAuthenticatedSocket(accessToken) {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;
  if (!apiBaseUrl) {
    throw new Error("VITE_API_BASE_URL is not configured");
  }

  const socketUrl = new URL(apiBaseUrl, window.location.origin);
  return io(socketUrl.origin, {
    auth: { token: accessToken },
  });
}

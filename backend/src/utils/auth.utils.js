import jwt from "jsonwebtoken";
import config from "../config/config.js";

export function generateAccessToken({ userId, role = "user" }) {
  return jwt.sign({ id: userId, role }, config.ACCESS_TOKEN_SECRET, {
    expiresIn: "7d",
  });
}

export function generateRefreshToken({ userId, role = "user" }) {
  return jwt.sign({ id: userId, role }, config.REFRESH_TOKEN_SECRET, {
    expiresIn: "15Min",
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, config.ACCESS_TOKEN_SECRET);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, config.REFRESH_TOKEN_SECRET);
}

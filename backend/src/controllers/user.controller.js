import userModel from "../models/user.model.js";
import orderModel from "../models/order.model.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../utils/auth.utils.js";
import bcrypt from "bcryptjs";

const USER_REFRESH_COOKIE = "userRefreshToken";
const LEGACY_REFRESH_COOKIE = "refreshToken";

function setUserRefreshCookie(res, refreshToken) {
  res.cookie(USER_REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    path: "/",
  });
  res.clearCookie(LEGACY_REFRESH_COOKIE, {
    httpOnly: true,
    path: "/",
  });
}

export async function registerUser(req, res) {
  const { name, email, password, mobilenumber, address, location } = req.body;

  const isUserAlreadyExists = await userModel.findOne({ email });

  if (isUserAlreadyExists) {
    return res.status(409).json({
      success: false,
      message: "User already exists",
    });
  }

  const user = await userModel.create({
    name,
    email,
    password: await bcrypt.hash(password, 12),
    mobilenumber,
    address,
    location,
  });

  const accessToken = generateAccessToken({
    userId: user._id,
    role: "user",
  });

  const refreshToken = generateRefreshToken({
    userId: user._id,
    role: "user",
  });

  setUserRefreshCookie(res, refreshToken);

  await userModel.findByIdAndUpdate(user._id, {
    refreshtoken: refreshToken,
  });

  return res.status(201).json({
    message: "User registered successfully",
    user: {
      name: user.name,
      email: user.email,
      mobilenumber: user.mobilenumber,
      address: user.address,
      location: user.location,
    },
    accessToken,
  });
}

export async function loginUser(req, res) {
  const { email, password } = req.body;

  const user = await userModel.findOne({ email });

  if (!user) {
    return res.status(401).json({
      message: "Invalid email or password",
    });
  }

  const isCorrectPassword = await bcrypt.compare(password, user.password);

  if (!isCorrectPassword) {
    return res.status(401).json({
      message: "Invalid email or password",
    });
  }

  const accessToken = generateAccessToken({
    userId: user._id,
    role: "user",
  });

  const refreshToken = generateRefreshToken({
    userId: user._id,
    role: "user",
  });

  setUserRefreshCookie(res, refreshToken);

  await userModel.findByIdAndUpdate(user._id, {
    refreshtoken: refreshToken,
  });

  return res.status(200).json({
    message: "User login successfully",
    user: {
      name: user.name,
      email: user.email,
    },
    accessToken,
  });
}

export async function logoutUser(req, res) {
  const refreshToken =
    req.cookies?.[USER_REFRESH_COOKIE] || req.cookies?.[LEGACY_REFRESH_COOKIE];

  if (refreshToken) {
    await userModel.findOneAndUpdate(
      { refreshtoken: refreshToken },
      { $unset: { refreshtoken: 1 } },
    );
  }

  res.clearCookie(USER_REFRESH_COOKIE, {
    httpOnly: true,
    path: "/",
  });
  res.clearCookie(LEGACY_REFRESH_COOKIE, {
    httpOnly: true,
    path: "/",
  });

  return res.status(200).json({
    message: "User logged out successfully",
  });
}

export async function refreshUser(req, res) {
  const refreshToken =
    req.cookies?.[USER_REFRESH_COOKIE] || req.cookies?.[LEGACY_REFRESH_COOKIE];

  if (!refreshToken) {
    return res.status(401).json({
      message: "Refresh token not found",
    });
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    return res.status(401).json({
      message: "Invalid or expired refresh token",
    });
  }

  if (decoded.role !== "user") {
    return res.status(401).json({
      message: "Invalid refresh token",
    });
  }

  const user = await userModel.findById(decoded.id);

  if (!user || refreshToken !== user.refreshtoken) {
    return res.status(401).json({
      message: "Invalid refresh token",
    });
  }

  const accessToken = generateAccessToken({ userId: user._id, role: "user" });
  const newRefreshToken = generateRefreshToken({ userId: user._id, role: "user" });

  await userModel.findByIdAndUpdate(user._id, {
    refreshtoken: newRefreshToken,
  });

  setUserRefreshCookie(res, newRefreshToken);

  return res.status(200).json({
    message: "Token refreshed successfully",
    accessToken,
  });
}

export async function getUser(req, res) {
  try {
    const [user, totalOrders] = await Promise.all([
      userModel
        .findById(req.user.id)
        .populate("likedFoods", "_id")
        .populate("savedFoods", "_id name video description price owner"),
      orderModel.countDocuments({
        user: req.user.id,
        status: { $in: ["placed", "accepted", "delivered"] },
      }),
    ]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobilenumber: user.mobilenumber,
        address: user.address,
        location: user.location,
        likedFoods: user.likedFoods,
        savedFoods: user.savedFoods,
        totalOrders,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to fetch user",
    });
  }
}

export async function updateUser(req, res) {
  const fields = ["name", "mobilenumber", "address"];
  const updates = {};

  for (const field of fields) {
    if (typeof req.body?.[field] === "string") {
      updates[field] = req.body[field].trim();
    }
  }

  if (req.body?.location !== undefined) {
    const { lat, lng } = req.body.location ?? {};
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Choose a valid delivery location",
      });
    }
    updates.location = { lat, lng };
  }

  if (
    (updates.name !== undefined &&
      (updates.name.length < 3 || updates.name.length > 30)) ||
    (updates.mobilenumber !== undefined && !updates.mobilenumber) ||
    (updates.address !== undefined &&
      (!updates.address || updates.address.length > 500))
  ) {
    return res.status(400).json({
      success: false,
      message: "Please enter valid profile details",
    });
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      success: false,
      message: "No profile details were provided",
    });
  }

  try {
    const user = await userModel
      .findByIdAndUpdate(
        req.user.id,
        { $set: updates },
        { new: true, runValidators: true },
      )
      .select("_id name email mobilenumber address location");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to update user profile",
    });
  }
}

import sellerModel from "../models/seller.model.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import {
    generateAccessToken,
    generateRefreshToken,
    verifyRefreshToken,
} from "../utils/auth.utils.js";

const SELLER_REFRESH_COOKIE = "sellerRefreshToken";
const LEGACY_REFRESH_COOKIE = "refreshToken";

function setSellerRefreshCookie(res, refreshToken) {
    res.cookie(SELLER_REFRESH_COOKIE, refreshToken, {
        httpOnly: true,
        path: "/",
    })
    res.clearCookie(LEGACY_REFRESH_COOKIE, {
        httpOnly: true,
        path: "/",
    })
}

export async function registerSeller(req, res) {
    
    const {name, email, password, mobilenumber, restaurantname, address, location} = req.body;

    const isSellerAlreadExists = await sellerModel.findOne({email})

    if(isSellerAlreadExists){
        return res.status(409).json({
            success:false,
            message:"Seller already exists"
        })
    }

    const seller = await sellerModel.create({
        name,
        email,
        password: await bcrypt.hash(password, 12),
        mobilenumber,
        restaurantname,
        address,
        location,
    })

    const accessToken = generateAccessToken({
        userId: seller._id,
        role: "seller",
    })

    const refreshToken = generateRefreshToken({
        userId: seller._id,
        role: "seller",
    })

    setSellerRefreshCookie(res, refreshToken)

    await sellerModel.findByIdAndUpdate(seller._id, {
        refreshtoken: refreshToken,
    })

    return res.status(201).json({
        message:"Seller registered successfully",
        seller:{
            name:seller.name,
            email:seller.email,
            mobilenumber:seller.mobilenumber,
            restaurantname:seller.restaurantname,
            address:seller.address,
            location:seller.location,
        },
        accessToken
    })

}

export async function loginSeller(req, res){
 const {email, password} = req.body;

    const seller = await sellerModel.findOne({email})

    if(!seller){
        return res.status(401).json({
            message:"Invalid email or password",
        })
    }

    const isCorrectPassword = await bcrypt.compare(password, seller.password)

    if(!isCorrectPassword){
        return res.status(401).json({
            message:"Invalid email or password"
        })
    }

    const accessToken = generateAccessToken({
        userId: seller._id,
        role: "seller",
    })

    const refreshToken = generateRefreshToken({
        userId: seller._id,
        role: "seller",
    })

    setSellerRefreshCookie(res, refreshToken)

    await sellerModel.findByIdAndUpdate(seller._id, {
        refreshtoken: refreshToken,
    })

    return res.status(200).json({
        message:"Seller login successfully",
        seller:{
            name:seller.name,
            email:seller.email
        },
        accessToken
    })

}

export async function logoutSeller(req, res) {
    const refreshToken =
        req.cookies?.[SELLER_REFRESH_COOKIE] || req.cookies?.[LEGACY_REFRESH_COOKIE]

    if (refreshToken) {
        await sellerModel.findOneAndUpdate(
            { refreshtoken: refreshToken },
            { $unset: { refreshtoken: 1 } },
        )
    }

    res.clearCookie(SELLER_REFRESH_COOKIE, {
        httpOnly: true,
        path: "/",
    })
    res.clearCookie(LEGACY_REFRESH_COOKIE, {
        httpOnly: true,
        path: "/",
    })

    return res.status(200).json({
        message: "Seller logged out successfully",
    })
}

export async function refreshSeller(req, res) {
    const refreshToken =
        req.cookies?.[SELLER_REFRESH_COOKIE] || req.cookies?.[LEGACY_REFRESH_COOKIE]

    if (!refreshToken) {
        return res.status(401).json({
            message: "Refresh token not found",
        })
    }

    let decoded
    try {
        decoded = verifyRefreshToken(refreshToken)
    } catch {
        return res.status(401).json({
            message: "Invalid or expired refresh token",
        })
    }

    if (decoded.role !== "seller") {
        return res.status(401).json({
            message: "Invalid refresh token",
        })
    }

    const seller = await sellerModel.findById(decoded.id)

    if (!seller || refreshToken !== seller.refreshtoken) {
        return res.status(401).json({
            message: "Invalid refresh token",
        })
    }

    const accessToken = generateAccessToken({
        userId: seller._id,
        role: "seller",
    })
    const newRefreshToken = generateRefreshToken({
        userId: seller._id,
        role: "seller",
    })

    await sellerModel.findByIdAndUpdate(seller._id, {
        refreshtoken: newRefreshToken,
    })

    setSellerRefreshCookie(res, newRefreshToken)

    return res.status(200).json({
        message: "Token refreshed successfully",
        accessToken,
    })
}

export async function getSeller(req, res) {
    try {
        const seller = await sellerModel.findById(req.user.id)

        if (!seller) {
            return res.status(404).json({
                success: false,
                message: "Seller not found",
            })
        }

        return res.status(200).json({
            success: true,
            seller: {
                _id: seller._id,
                name: seller.name,
                email: seller.email,
                mobilenumber: seller.mobilenumber,
                restaurantname: seller.restaurantname,
                address: seller.address,
                location: seller.location,
            },
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to fetch seller",
        })
    }
}

export async function updateSeller(req, res) {
    const fields = ["name", "restaurantname", "mobilenumber", "address"];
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
                message: "Choose a valid restaurant location",
            })
        }
        updates.location = { lat, lng }
    }

    if (
        (updates.name !== undefined && (updates.name.length < 3 || updates.name.length > 30)) ||
        (updates.restaurantname !== undefined && !updates.restaurantname) ||
        (updates.mobilenumber !== undefined && !updates.mobilenumber) ||
        (updates.address !== undefined && (!updates.address || updates.address.length > 500))
    ) {
        return res.status(400).json({
            success: false,
            message: "Please enter valid restaurant profile details",
        })
    }

    if (Object.keys(updates).length === 0) {
        return res.status(400).json({
            success: false,
            message: "No profile details were provided",
        })
    }

    try {
        const seller = await sellerModel.findByIdAndUpdate(
            req.user.id,
            { $set: updates },
            { new: true, runValidators: true },
        ).select("_id name email mobilenumber restaurantname address location")

        if (!seller) {
            return res.status(404).json({
                success: false,
                message: "Seller not found",
            })
        }

        return res.status(200).json({
            success: true,
            seller,
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to update seller profile",
        })
    }
}

export async function getPublicSeller(req, res) {
    const { sellerId } = req.params

    if (!mongoose.isValidObjectId(sellerId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid seller ID",
        })
    }

    try {
        const seller = await sellerModel
            .findById(sellerId)
            .select("name restaurantname address location mobilenumber email")
            .lean()

        if (!seller) {
            return res.status(404).json({
                success: false,
                message: "Seller not found",
            })
        }

        return res.status(200).json({
            success: true,
            seller,
        })
    } catch {
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve seller",
        })
    }
}
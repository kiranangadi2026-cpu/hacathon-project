import { verifyAccessToken } from "../utils/auth.utils.js"

export function authenticate(req, res, next) {
    const authorization = req.headers.authorization
    const [scheme, accessToken] = authorization?.split(" ") ?? []

    if (scheme !== "Bearer" || !accessToken) {
        return res.status(401).json({
            success: false,
            message: "Access token not found in the request header",
        })
    }

    try {
        const decoded = verifyAccessToken(accessToken)
        req.user = decoded
        next()
    } catch {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired access token",
        })
    }
}

export function authenticateSeller(req, res, next) {
    return authenticate(req, res, () => {
        if (req.user?.role !== "seller") {
            return res.status(403).json({
                success: false,
                message: "Seller authentication required",
            })
        }

        next()
    })
}

export function authenticateUser(req, res, next) {
    return authenticate(req, res, () => {
        if (req.user?.role !== "user") {
            return res.status(403).json({
                success: false,
                message: "User authentication required",
            })
        }

        next()
    })
}

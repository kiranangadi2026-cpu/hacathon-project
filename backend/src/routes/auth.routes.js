import {Router} from "express"
import {getUser, loginUser,logoutUser,refreshUser,registerUser} from "../controllers/user.controller.js";
import { loginSellerValidator, loginUserValidator, registerSellerValidator, registerUserValidator } from "../validators/auth.validator.js";
import { getPublicSeller, getSeller, loginSeller, logoutSeller, refreshSeller, registerSeller } from "../controllers/seller.controller.js";
import { authenticateSeller, authenticateUser } from "../middlewares/auth.middleware.js";

const router = Router()

//User-Routes 
router.post("/user-register", registerUserValidator, registerUser)
router.post("/user-login", loginUserValidator , loginUser)
router.post("/user-refresh", refreshUser)
router.post("/user-logout", logoutUser)
router.get("/user-get", authenticateUser, getUser)

//seller-routes
router.post("/seller-register",registerSellerValidator, registerSeller)
router.post("/seller-login" ,loginSellerValidator ,loginSeller)
router.post("/seller-refresh", refreshSeller)
router.post("/seller-logout", logoutSeller)
router.get("/seller-get", authenticateSeller, getSeller)
router.get("/seller-public/:sellerId", getPublicSeller)


export default router;
import {upload} from "../middlewares/multer.middleware.js"
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { Router } from "express";
import {registerUser,
        loginUser,
        logoutUser,
        updateUser,
        changePassword,
        refreshAccessToken,
        getCurrentUser,
        deleteAccount} from "../controllers/user.controller.js";
import { verifyRole } from "../middlewares/role.middleware.js";

const router = Router()

router.route("/register").post(
    upload.fields([
        {
            name: "avatar",
            maxCount: 1
        }
    ]),
    registerUser)


router.route("/login").post(loginUser)

// secured routes

router.route("/logout").post(verifyJWT, logoutUser)
router.route("/refresh-token").post(refreshAccessToken)
router.route("/change-password").patch(verifyJWT, changePassword)
router.route("/current-user").get(verifyJWT, getCurrentUser)
router.route("/update-account").patch(verifyJWT, updateUser)
router.route("/delete-account").delete(verifyJWT, deleteAccount)





export default router
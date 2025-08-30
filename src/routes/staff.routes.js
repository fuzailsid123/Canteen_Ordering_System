import { Router } from "express";
import {
    assignStaffToCanteen,
    updateStaff,
    getMyOrders,
    getStaffById,
    deleteOwnProfile
} from "../controllers/staff.controller.js"
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyRole } from "../middlewares/role.middleware.js";


const router = Router()

router.route("/assign").post(verifyJWT, verifyRole("admin"), assignStaffToCanteen)

router.use(verifyJWT, verifyRole("staff"))

router.route("/:staffId").get(getStaffById)
router.route("/update/:staffId").patch(updateStaff)
router.route("/my-orders").get(getMyOrders)
router.route("/delete/:staffId").delete(deleteOwnProfile)

export default router

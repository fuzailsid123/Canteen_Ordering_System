import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyRole } from "../middlewares/role.middleware.js";
import {
    getAllUsers,
    getAllCanteens,
    getAllOrders,
    getAllProducts,
    getStaffById,
    getUserById,
    getSystemStats,
    getRevenueStats,
    getCanteenStats,
    deleteProduct,
    deleteUser,
    deleteStaff,
    assignStaffToCanteen,
} from "../controllers/admin.controller.js"

const router = Router()

router.use(verifyJWT, verifyRole("admin"))

router.route("/system/stats").get(getSystemStats)

router.route("/users").get(getAllUsers)
router.route("/users/:userId").get(getUserById)
router.route("/users/:userId").delete(deleteUser)

router.route("/staff/:staffId").get(getStaffById)
router.route("/staff/assign").post(assignStaffToCanteen)
router.route("/staff/:staffId").delete(deleteStaff)
router.route("/canteens").get(getAllCanteens)
router.route("/:canteenId/stats").get(getCanteenStats)



router.route("/products").get(getAllProducts)
router.route("/products/:productId").delete(deleteProduct)

router.route("/orders/revenue/stats").get(getRevenueStats)
router.route("/orders").get(getAllOrders)


export default router
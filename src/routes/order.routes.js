import { Router } from "express";
import {
  placeOrder,
  getOrders,
  getOrderById,
  cancelOrder,
  retryPayment,
  trackOrder
} from "../controllers/order.controller.js"
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyRole } from "../middlewares/role.middleware.js";

const router = Router()

router.use(verifyJWT, verifyRole("customer"))

router.route("/Order").post(placeOrder)
router.route("/orders/:customerId").get(getOrders)
router.route("/:orderId").get(getOrderById)
router.route("/:orderId/cancel").patch(cancelOrder)
router.route("/:orderId/retry-payment").post(retryPayment)
router.route("/:orderId/track").get(trackOrder)

export default router
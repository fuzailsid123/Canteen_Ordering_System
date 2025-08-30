import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyRole } from "../middlewares/role.middleware.js";
import {
    getCustomer,
    updateCustomerProfile,
    manageFavourites,
    getFavorites 
} from "../controllers/customer.controller.js"


const router = Router()

router.use(verifyJWT, verifyRole("customer"))

router.route("/:customerId").get(getCustomer)
router.route("/update/:customerId").patch(updateCustomerProfile)

router.route("/favorites/all").get(getFavorites)
router.route("/favorites/:productId").post(manageFavourites)

// router.route("/orders").post(placeOrder)
// router.route("/orders").get(getOrders)
// router.route("/orders/:orderId").get(getOrderById)
// router.route("/orders/:orderId/cancel").post(cancelOrder)
// router.route("/order/:orderId/retryPayment").post(retryPayment)
// router.route("/order/:orderId/track").get(trackOrder)

export default router;

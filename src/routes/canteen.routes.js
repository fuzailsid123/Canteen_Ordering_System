import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyRole } from "../middlewares/role.middleware.js";
import {
    createCanteen,
    getCanteens,
    getCanteenById,
    deleteCanteen,
    updateCanteen,
    getMenu,
    getOrdersForCanteen,
    updateOrderStatus    
} from "../controllers/canteen.controller.js"

const router = Router()

router.use(verifyJWT)

router.route("/create").post(verifyRole("admin"), createCanteen)
router.route("/canteens").get(verifyRole("admin"), getCanteens)
router.route("/:canteenId").get(verifyRole("admin"), getCanteenById)
router.route("/update/:canteenId").patch(verifyRole("admin"), updateCanteen)
router.route("/delete/:canteenId").delete(verifyRole("admin"), deleteCanteen)


router.route("/menu/:canteenId").get(getMenu)
router.route("/orders").get(getOrdersForCanteen)
router.route("/orders/:orderId/status").patch(updateOrderStatus)


export default router
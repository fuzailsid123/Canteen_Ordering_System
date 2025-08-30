import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyRole } from "../middlewares/role.middleware.js";
import {
    createProduct,
    updateProduct,
    deleteProduct,
    toggleAvailability,
    updateStock,
    getAllProducts,
    getProductById,
    getProductByCanteen,
    getProductByCategory
} from "../controllers/product.controller.js"
import { upload } from "../middlewares/multer.middleware.js";

const router = Router()

router.use(verifyJWT)

router.route("/create").post(verifyRole("staff"), upload.single("image"), createProduct)
router.route("/update/:productId").patch(verifyRole("staff"), upload.single("image"),updateProduct)
router.route("/delete/:productId").delete(verifyRole("staff"), deleteProduct)
router.route("/toggle/:productId").patch(verifyRole("staff"), toggleAvailability)
router.route("/stock/:productId").patch(verifyRole("staff"), updateStock)

router.route("/all").get(getAllProducts);
router.route("/product/:productId").get(getProductById);
router.route("/canteen/:canteenId").get(getProductByCanteen);
router.route("/category/search").get(getProductByCategory);

export default router
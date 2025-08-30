import express from "express"
import dotenv from "dotenv"
import cookieParser from "cookie-parser"
import connect from "./src/db/index.js"
import cors from "cors"
const app = express()

dotenv.config({
    path: './.env'
})

app.use(cors({
    origin: process.env.CORS_ORIGIN, // which origin we are allowing
    credentials: true
}))

app.use(express.urlencoded({extended: true}))
app.use(express.static("public"))
app.use(express.json())
app.use(cookieParser())


import userRouter from "./src/routes/user.routes.js"
import customerRouter from "./src/routes/customer.routes.js"
import orderRouter from "./src/routes/order.routes.js"
import productRouter from "./src/routes/product.routes.js"
import canteenRouter from "./src/routes/canteen.routes.js"
import adminRouter from "./src/routes/admin.routes.js"
import staffRouter from "./src/routes/staff.routes.js"

app.use("/api/v1/users", userRouter)
app.use("/api/v1/customers", customerRouter)
app.use("/api/v1/staff", staffRouter)
app.use("/api/v1/orders", orderRouter)
app.use("/api/v1/products", productRouter)
app.use("/api/v1/canteens", canteenRouter)
app.use("/api/v1/admin", adminRouter)



connect()
.then(() => {
    app.listen(process.env.PORT || 8000, () => {
        console.log(`⚙️ Server is running at port : ${process.env.PORT}`);
    })
})
.catch((err) => {
    console.log("MONGO db connection failed !!! ", err);
})






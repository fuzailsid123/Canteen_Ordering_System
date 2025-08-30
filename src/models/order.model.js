import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Customer",
        required: true
    },
    canteen: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Canteen",
        required: true
    },
    products: [
        {
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true
        },
        quantity: {
            type: Number,
            required: true,
            min: 1
        }
        }
    ],
    totalPrice: {
        type: Number,
        required: true
    },
    paymentMethod: {
      type: String,
      enum: ["stripe", "cash"],
      default: "stripe",
    },
    paymenyIntentId: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        enum: ["pending", "confirmed", "completed", "cancelled"],
        default: "pending"
    },
    paymentStatus: {
        type: String,
        enum: ["unpaid", "paid"],
        default: "unpaid"
    }
}, {timestamps: true})

export const Order = mongoose.model("Order", orderSchema)

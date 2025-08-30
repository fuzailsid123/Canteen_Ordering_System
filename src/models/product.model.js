import mongoose from "mongoose";

const productSchema = mongoose.Schema({
    canteen: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Canteen",
        required: true
    },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    image: {
        url: String,
        public_id: String
    },
    category: {
        type: String,
        enum: ["snacks", "beverages", "meals", "other"],
        default: "other"
    },
    stock: {
        type: Number,
        default: 0
    },
    isAvailable: {
        type: Boolean,
        default: true
    }
}, {timestamps: true})


export const Product = mongoose.model("Product", productSchema) 
import mongoose from "mongoose";

const staffSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    staffId: {
        type: String,
        required: true,
        trim: true,
        unique: true
    },
    position: {
        type: String,
        required: true
    },
    shift: {
        type: String,
        required: true,
        enum: ["morning", "evening", "night"]
    },
    products: [
        { type: mongoose.Schema.Types.ObjectId, 
          ref: "Product" 
        }
    ],
    handleOrders: [
        { type: mongoose.Schema.Types.ObjectId, 
          ref: "Order" 
        }
    ],
    canteen: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Canteen",
        default: null
    }

}, {timestamps: true})

export const Staff = mongoose.model("Staff", staffSchema)
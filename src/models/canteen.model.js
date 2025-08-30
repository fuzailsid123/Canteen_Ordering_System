import mongoose from "mongoose";

const canteenSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  location: {
    type: String,
    required: true
  },
  staff: [
    {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Staff",
    default: []
    }
  ],
  products: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product"
  }],
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true })


export const Canteen = mongoose.model("Canteen", canteenSchema)
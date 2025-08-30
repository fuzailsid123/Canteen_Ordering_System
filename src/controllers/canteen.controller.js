import { isValidObjectId } from "mongoose";
import { Canteen } from "../models/canteen.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Staff } from "../models/staff.model.js";
import { Order } from "../models/order.model.js"
import { Product } from "../models/product.model.js";

const createCanteen = asyncHandler(async(req,res) => {
    const {name, location, staffId} = req.body
    if(!name || !location) {
        throw new ApiError(400, "Name, location and staffId are required")
    }

    let staff = null;

    if (staffId) {
        if (!isValidObjectId(staffId)) {
        throw new ApiError(400, "Invalid staffId");
        }

        staff = await Staff.findById( staffId );
        if (!staff) {
        throw new ApiError(404, "Staff not found");
        }

        if (staff.canteen) {
        throw new ApiError(403, "Staff is already assigned to a canteen");
        }
    }


    const canteen = await Canteen.create({name, location, staff: staff?._id || null})

    if (staff) {
        staff.canteen = canteen._id;
        await staff.save();
    }


    const canteen_info = await Canteen.findById(canteen._id)
    .populate({
        path: "staff",
        select: "staffId position shift",
        populate: {
            path: "user",
            select: "fullname email phone"
        }
    })

    return res
    .status(200)
    .json(new ApiResponse(200, canteen_info, "Canteen created successfully"))

})

const getCanteens = asyncHandler(async (req,res) => {
    const canteens = await Canteen.find().select("name location")

    return res
    .status(200)
    .json(new ApiResponse(200, canteens, "All canteens fetched successfully"))
})

const getCanteenById = asyncHandler(async(req,res) => {
    const {canteenId} = req.params
    if(!isValidObjectId(canteenId)) {
        throw new ApiError(400, "Invalid Id")
    } 

    const canteen = await Canteen.findById(canteenId)
    .populate("staff", "staffId position shift")
    .populate("products", "name price")

    if(!canteen) {
        throw new ApiError(404, "Canteen not found")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, canteen, "Canteen fetched successfully"))
})

const updateCanteen = asyncHandler(async(req,res) => {
    const {canteenId} = req.params
    const { name, location } = req.body

    if(!isValidObjectId(canteenId)) throw new ApiError(400, "Invalid Id");

    if(!name && !location) throw new ApiError(404, "Name and location is required");

    const canteen = await Canteen.findById(canteenId)
    if(!canteen) throw new ApiError(403, "Canteen doesn't exist");

    if(req.user.role !== "admin" && canteen.staff.toString() !== req.user._id.toString) throw new ApiError(403, "Unauthorized to update this canteen");

    if(name) canteen.name = name;
    if(location) canteen.location = location;

    await canteen.save()

    return res
    .status(200)
    .json(new ApiResponse(200, canteen, "Canteen updated successfully"))    
    
})

const deleteCanteen = asyncHandler(async (req, res) => {
  const { canteenId } = req.params;
  if (!isValidObjectId(canteenId)) throw new ApiError(400, "Invalid canteenId");

  const canteen = await Canteen.findById(canteenId);
  if (!canteen) throw new ApiError(404, "Canteen not found");

  if(req.user.role !== "admin" && canteen.staff.toString() !== req.user._id.toString) throw new ApiError(403, "Unauthorized to update this canteen");

  await canteen.deleteOne();

  await Staff.findByIdAndUpdate(canteen.staff, { $unset: { canteen: "" } });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Canteen deleted successfully"));
});

const getMenu = asyncHandler(async (req,res) => {
    const {canteenId} = req.params
    if(!isValidObjectId(canteenId)) throw  new ApiError(400, "Invalid Id");

    const products = await Product.find({canteen: canteenId}).select(" name price description ")

    if(!products) throw new ApiError(403, "Products doesn't exist");

    return res
    .status(200)
    .json(new ApiResponse(200, products, "Menu fetched successfully"))
})

const getOrdersForCanteen = asyncHandler(async (req, res) => {
  const staff = await Staff.findOne({ user: req.user._id }).populate("canteen");

  if (!staff || !staff.canteen)throw new ApiError(403, "You are not assigned to any canteen");

  const orders = await Order.find({ canteen: staff.canteen._id })
    .populate("customer", "username email")
    .populate("products.product", "name price");

  return res
    .status(200)
    .json(new ApiResponse(200, orders, "Orders fetched successfully"));
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const { status } = req.query;

  if (!["pending", "preparing", "ready", "completed"].includes(status)) {
    throw new ApiError(400, "Invalid order status");
  }

  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, "Order not found");

  const staff = await Staff.findOne({ user: req.user._id });
  if (!staff || staff.canteen.toString() !== order.canteen.toString()) {
    throw new ApiError(403, "Unauthorized to update this order");
  }

  order.status = status;
  await order.save();

  return res
    .status(200)
    .json(new ApiResponse(200, order, "Order status updated successfully"));
});

export {
    createCanteen,
    getCanteens,
    getCanteenById,
    deleteCanteen,
    getMenu,
    getOrdersForCanteen,
    updateCanteen,
    updateOrderStatus
}
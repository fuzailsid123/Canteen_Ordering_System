import { isValidObjectId } from "mongoose";
import { Staff } from "../models/staff.model.js";
import { Customer } from "../models/customer.model.js"
import { Order } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import { User } from "../models/user.model.js"
import { Canteen } from "../models/canteen.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const getAllUsers = asyncHandler(async(req,res) => {
    const users = await User.find().select("-password")
    if (users.length === 0) throw new ApiError(404, "No users exist");

    return res
    .status(200)
    .json(new ApiResponse(200, users,"All users fetched successfully"))
})

const getUserById = asyncHandler(async(req,res) => {
    const { userId } =req.params
    if(!isValidObjectId(userId)) throw new ApiError(404, "invalid Id");

    const user = await User.findById(userId).select(" username email phone ")
    if(!user) throw new ApiError(404, "User doesn't exist");

    return res
    .status(200)
    .json(new ApiResponse(200, user, "User fetched successfully"))
})

const deleteUser = asyncHandler(async (req,res) => {
    const { userId } = req.params
    if(!isValidObjectId(userId)) throw new ApiError(400, "Invalid Id");

    const deleted = await User.findByIdAndDelete(userId)
    if(!deleted) throw  new ApiError(404, "User doesn't exist");

    return res
    .status(200)
    .json(new ApiResponse(200, {}, "User deleted successfully"));
})

// Staff management

const getStaffById = asyncHandler(async (req,res) => {
    const { staffId } = req.params
    if(!isValidObjectId(staffId)) throw new ApiError(400, "Invalid Id");

    const staff = await Staff.findById(staffId)
    .populate("canteen", "name location")
    .populate("user", "fullname email")

    if(!staff) throw new ApiError(404,"Staff doesn't exist");

    return res
    .status(200)
    .json(new ApiResponse(200, staff, "Staff fetched successfully"))
})

const assignStaffToCanteen = asyncHandler(async (req, res) => { //admin-side
  const { staffId, canteenId, products } = req.body;

  if (!staffId || !canteenId) {
    throw new ApiError(400, "StaffId and canteenId are required");
  }

  if (!isValidObjectId(canteenId)) {
    throw new ApiError(400, "StaffId or canteenId is Invalid");
  }

  const staff = await Staff.findById(staffId)
  if (!staff) {
    throw new ApiError(404,"No staff profile found with this staffId. Register user first.");
  }

  if (staff.canteen) {
    throw new ApiError(400, "This staff is already assigned to a canteen");
  }

  // check if canteen exists
  const canteen = await Canteen.findById(canteenId);
  if (!canteen) {
    throw new ApiError(404, "Canteen not found");
  }

  staff.canteen = canteenId;

  await staff.save();

  const populatedStaff = await Staff.findById(staff._id)
    .populate("user", "fullname email phone")
    .populate("canteen", "name location")

  return res
    .status(201)
    .json(new ApiResponse(201, populatedStaff, "Staff assigned successfully"));
});

const deleteStaff = asyncHandler(async (req,res) => {
    const { staffId } = req.params
    if(!isValidObjectId(staffId)) throw new ApiError(400, "Invalid Id");

    await Staff.findByIdAndDelete(staffId)

    return res
    .status(200)
    .json(new ApiResponse(200, {}, "Staff removed successfully"))
})

// Canteen Management

const getAllCanteens = asyncHandler(async (req,res) => {
    const canteens = await Canteen.find()
    .populate({
        path: "staff",
        select: "shift position",
        populate: {
            path: "user",
            select: "fullname email"
        }
    })
    .populate("products", "name price")

    if(!canteens) throw new ApiError(404, "No canteens exist");

    return res
    .status(200)
    .json(new ApiResponse(200, canteens, "All canteens fetched successfully"))
})

const getCanteenStats = asyncHandler(async(req,res) => {
    const { canteenId } = req.params
    if(!isValidObjectId(canteenId)) throw new ApiError(400, "Invalid Id");

    const orders = await Order.find({ canteen: canteenId });
    const revenue = orders.reduce(
        (sum, order) =>
        sum +
        order.products.reduce((pSum, p) => pSum + p.quantity * p.price, 0),
        0
    );

    return res
        .status(200)
        .json(new ApiResponse(200, { orders: orders.length, revenue }, "Canteen stats fetched"));
    
})

// Product Management

const getAllProducts = asyncHandler(async(req,res) => {
    const products = await Product.find().populate("canteen", "name location")
    if(!products) throw new ApiError(404, "No products");

    return res
    .status(200)
    .json(new ApiResponse(200, products, "All products fetched successfully"))
})

const  deleteProduct = asyncHandler(async(req,res) => {
    const {productId} = req.params
    if(!isValidObjectId(productId)) throw new ApiError(400, "invalid Id");

    await Product.findByIdAndDelete(productId)

    return res
    .status(200)
    .json(200, {}, "Deleted product successfully")
})

// Order Management

const getAllOrders = asyncHandler(async(req,res) => {
    const orders = await Order.find()
    .populate("canteen", "name location")
    .populate("products.product", "price name")
    .populate({
        path: "customer",
        select: "type rollNo department facultyId",
        populate: {
            path: "user",
            select: "fullname email"
        }
    })

    return res
    .status(200)
    .json(new ApiResponse(200, orders, "Orders fetched successfully"))
})

const getRevenueStats = asyncHandler(async (req, res) => {
  const { from, to } = req.query;

  // optional date filtering
  const matchStage = { status: "completed" };
  if (from || to) {
    matchStage.createdAt = {};
    if (from) matchStage.createdAt.$gte = new Date(from);
    if (to) matchStage.createdAt.$lte = new Date(to);
  }

  // Aggregation pipeline
  const stats = await Order.aggregate([
    { $match: matchStage },

    // expand products
    { $unwind: "$products" },

    // calculate revenue per product line
    {
      $group: {
        _id: null,
        totalRevenue: {
          $sum: { $multiply: ["$products.quantity", "$products.price"] },
        },
        totalOrders: { $addToSet: "$_id" },
      },
    },
    {
      $project: {
        _id: 0,
        totalRevenue: 1,
        totalOrders: { $size: "$totalOrders" },
      },
    },
  ]);

  // revenue by canteen
  const revenueByCanteen = await Order.aggregate([
    { $match: matchStage },
    { $unwind: "$products" },
    {
      $group: {
        _id: "$canteen",
        revenue: { $sum: { $multiply: ["$products.quantity", "$products.price"] } },
        orders: { $addToSet: "$_id" },
      },
    },
    {
      $project: {
        canteen: "$_id",
        _id: 0,
        revenue: 1,
        totalOrders: { $size: "$orders" },
      },
    },
    {
      $lookup: {
        from: "canteens",
        localField: "canteen",
        foreignField: "_id",
        as: "canteen",
      },
    },
    { $unwind: "$canteen" },
    {
      $project: {
        revenue: 1,
        totalOrders: 1,
        "canteen._id": 1,
        "canteen.name": 1,
        "canteen.location": 1,
      },
    },
  ]);

  const revenueTrend = await Order.aggregate([
    { $match: matchStage },
    { $unwind: "$products" },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        dailyRevenue: {
          $sum: { $multiply: ["$products.quantity", "$products.price"] },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // top products (by revenue)
  const topProducts = await Order.aggregate([
    { $match: matchStage },
    { $unwind: "$products" },
    {
      $group: {
        _id: "$products.product",
        revenue: {
          $sum: { $multiply: ["$products.quantity", "$products.price"] },
        },
        quantitySold: { $sum: "$products.quantity" },
      },
    },
    { $sort: { revenue: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: "products",
        localField: "_id",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: "$product" },
    {
      $project: {
        revenue: 1,
        quantitySold: 1,
        "product._id": 1,
        "product.name": 1,
        "product.price": 1,
      },
    },
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        overview: stats[0] || { totalRevenue: 0, totalOrders: 0 },
        revenueByCanteen,
        revenueTrend,
        topProducts,
      },
      "Revenue stats fetched successfully"
    )
  );
});


// Analytics

const getSystemStats = asyncHandler(async (req, res) => {
  console.log("System stats route hit")

  const totalUsers = await User.countDocuments();
  const totalStaff = await Staff.countDocuments();
  const totalCanteens = await Canteen.countDocuments();
  const totalOrders = await Order.countDocuments();
  const totalProducts = await Product.countDocuments();

  return res
  .status(200)
  .json(new ApiResponse(200, {
      totalUsers,
      totalStaff,
      totalCanteens,
      totalOrders,
      totalProducts,
    }, "System stats fetched")
  );
});

export {
    getAllUsers,
    getAllCanteens,
    getAllOrders,
    getAllProducts,
    getStaffById,
    getUserById,
    getSystemStats,
    getRevenueStats,
    getCanteenStats,
    deleteProduct,
    deleteUser,
    deleteStaff,
    assignStaffToCanteen
}


import mongoose, { isValidObjectId } from "mongoose";
import Stripe from "stripe";
import { Order } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import { Customer } from "../models/customer.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const placeOrder = asyncHandler(async (req, res, next) => {
  const customerId = req.user._id;
  const { canteenId, products } = req.body;

  if (!isValidObjectId(customerId)) {
    throw new ApiError(404, "Invalid Id");
  }

  if (!canteenId || !products?.length) {
    throw new ApiError(400, "Canteen and products are required");
  }

  const customerProfile = await Customer.findOne({ user: customerId });
  if (!customerProfile) throw new ApiError(404, "Customer profile not found");

  const productIds = products.map(
    (p) => new mongoose.Types.ObjectId(p.productId)
  );

  const productData = await Product.aggregate([
    {
      $match: {
        _id: { $in: productIds },
        canteen: new mongoose.Types.ObjectId(canteenId),
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        price: 1,
      },
    },
  ]);

  if (productData.length !== products.length) {
    throw new ApiError(
      400,
      "Some products are invalid or not from this canteen"
    );
  }

  let totalPrice = 0;
  const orderProducts = products.map((p) => {
    const productInfo = productData.find(
      (d) => d._id.toString() === p.productId
    );
    const itemTotal = productInfo.price * p.quantity;
    totalPrice += itemTotal;
    return {
      product: p.productId,
      quantity: p.quantity,
    };
  });

  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(totalPrice * 100), // convert to cents
    currency: "usd",
    metadata: { customerId: customerProfile._id.toString() },
  });


  const order = await Order.create({
    customer: customerProfile._id,
    canteen: canteenId,
    products: orderProducts,
    totalPrice,
    status: "pending",
    paymentStatus: "unpaid",
    paymentIntentId: paymentIntent.id,
  });

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        orderId: order._id,
        clientSecret: paymentIntent.client_secret,
      },
      "Order placed successfully. Complete payment to confirm."
    )
  );
});

const getOrders = asyncHandler(async (req, res) => {
  const {customerId} = req.params;
  if (!isValidObjectId(customerId)) {
    throw new ApiError(404, "Invalid Id");
  }

  const orders = await Order.find({ customer: customerId })
    .populate({
      path: "products.product",
      select: "name price description",
    })
    .populate({
      path: "canteen",
      select: "name location",
    })
    .sort({ createdAt: -1 })
    .lean();

  if (!orders || orders.length === 0) {
    throw new ApiError(404, "No order for this customer");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, orders, "Orders fetched Successfully"));
});

const getOrderById = asyncHandler(async (req, res) => {
  // const customerId = req.user._id;
  const { orderId } = req.params;

  if (!isValidObjectId(orderId)) {
    throw new ApiError(400, "Invalid order Id");
  }

  const order = await Order.findById(orderId)
    .populate("products.product", "name price description")
    .populate("canteen", "name location")
    .lean();

  if (!order) {
    throw new ApiError(404, "No order for this customer");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, order, "Order fetched Successfully"));
});

const cancelOrder = asyncHandler(async (req, res) => {
  const customerId = req.user._id;
  const { orderId } = req.params;

  if (!isValidObjectId(orderId)) {
    throw new ApiError(400, "Invalid Order ID");
  }

  const order = await Order.findOne({ _id: orderId, customer: customerId });

  if (!order) {
    throw new ApiError(404, "Order not found for this customer");
  }

  if (order.status === "completed") {
    throw new ApiError(400, "Completed orders cannot be cancelled");
  }
  if (order.status === "cancelled") {
    throw new ApiError(400, "Order is already cancelled");
  }

  order.status = "cancelled";
  await order.save();

  return res
    .status(200)
    .json(new ApiResponse(200, order, "Order cancelled successfully"));
});

const retryPayment = asyncHandler(async (req, res) => {
  const { orderId } = req.params;

  if(!isValidObjectId(orderId)) {
    throw new ApiError(404, "Invalid Id")
  }

  const order = await Order.findOne({
    _id: orderId,
    customer: req.user._id,
  });

  if (!order) {
    throw new ApiError(404, "Order not found");
  }

  if (order.status !== "pending") {
    throw new ApiError(400, "Cannot retry payment for a non-pending order");
  }

  if (order.paymentStatus === "paid") {
    throw new ApiError(400, "Order is already paid");
  }

  // Stripe PaymentIntent (mock for now, add later when ready)
  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(order.totalPrice * 100), // in cents
    currency: "usd",
    metadata: { orderId: order._id.toString() },
  });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { clientSecret: paymentIntent.client_secret },
        "Payment retried successfully"
      )
    );
});

const trackOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.params;

  if(!isValidObjectId(orderId)) {
    throw new ApiError(404, "Invalid Id")
  }
  
  const order = await Order.findOne({
    _id: orderId,
    customer: req.user._id,
  })
    .populate("products.product", "name price")
    .populate("canteen", "name location");

  if (!order) {
    throw new ApiError(404, "Order not found");
  }

  const orderStatus = {
    orderId: order._id,
    status: order.status,
    paymentStatus: order.paymentStatus,
    totalPrice: order.totalPrice,
    canteen: order.canteen,
    products: order.products.map((p) => ({
      name: p.product.name,
      quantity: p.quantity,
      price: p.product.price,
    })),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };

  return res
    .status(200)
    .json(new ApiResponse(200, orderStatus, "Order tracked successfully"));
});

export { 
  placeOrder,
  getOrders,
  getOrderById,
  cancelOrder,
  retryPayment,
  trackOrder
};

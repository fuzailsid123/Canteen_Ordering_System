import { Customer } from "../models/customer.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import mongoose, { isValidObjectId } from "mongoose";
import { Product } from "../models/product.model.js";

const getCustomer = asyncHandler(async (req,res) => {
    const {customerId} = req.params
    if(!isValidObjectId(customerId)) {
        throw new ApiError(404, "Invalid Object Id")
    }

    

    const customer = await Customer.findById(customerId).populate(
        "user", "username email role avatar"
    ).populate("favourites", "name price")

    if(!customer) {
        throw new ApiError(408, "Customer doesn't exist")
    }

    if(customer.user._id.toString() !== req.user._id.toString()){
        throw new ApiError(404, "You can only see your profile")
    }

    let customerProfile = {
        _id: customer._id,
        user: customer.user,
        type: customer.type,
        favourites: customer.favourites,
        createdAt: customer.createdAt
    }

    if (customer.type === "student") {
        customerProfile = {
            ...customerProfile,
            rollNo: customer.rollNo,
            department: customer.department,
            semester: customer.semester,
            section: customer.section,
            hostel: customer.hostel,
        };
    }

    if (customer.type === "faculty") {
        customerProfile = {
            ...customerProfile,
            designation: customer.designation,
            facultyId: customer.facultyId,
            department: customer.department,
        };
    }

    return res
    .status(200)
    .json(new ApiResponse(200, customerProfile, "Customer fetched Successfully"))

})

const updateCustomerProfile = asyncHandler(async (req, res) => {
    const { customerId } = req.params;
    const updates = req.body;

    if(!isValidObjectId(customerId)){
        throw new ApiError(404, "Invalid Id")
    }

    const customer = await Customer.findById(customerId).populate("user", "username email role");
    if (!customer) {
        throw new ApiError(404, "Customer doesn't exist");
    }

    if(req.user?._id.toString() !== customer.user?._id.toString()) {
        throw new ApiError(404, "You can only update your own profile")
    }

    const baseFields = ["favourites"];
    baseFields.forEach((field) => {
        if (updates[field] !== undefined) {
        customer[field] = updates[field];
        }
    });

    if (customer.type === "student") {
        const studentFields = ["department", "semester", "section", "hostel"];
        studentFields.forEach((field) => {
        if (updates[field] !== undefined) {
            customer[field] = updates[field];
        }
        });
    }

    if (customer.type === "faculty") {
        const facultyFields = ["designation", "department"];
        facultyFields.forEach((field) => {
        if (updates[field] !== undefined) {
            customer[field] = updates[field];
        }
        });
    }

    await customer.save({ validateBeforeSave: true });

    return res
    .status(200)
    .json(new ApiResponse(200, customer, "Customer profile updated successfully"));
});

const manageFavourites = asyncHandler(async(req,res) => {
    const {productId} = req.params
    if(!isValidObjectId(productId)){
        throw new ApiError(400, "Invalid Id")
    }

    const product = await Product.findById(productId)
    if(!product) {
        throw new ApiError(404, "Product with this id doesn't exist")
    }

    const customer = await Customer.findOne({user: req.user?._id})
    if(!customer) {
        throw new ApiError(404, "Customer profile not found")
    }

    const isFavourite = customer.favourites.includes(productId)

    if(isFavourite) {
       customer.favourites = customer.favourites.filter((fav) => fav.toString() !== productId.toString())
    } else {
        customer.favourites.push(productId)
    }

    await customer.save()

    return res
    .status(200)
    .json(new ApiResponse(200, {favourites: customer.favourites}, isFavourite ? "Removed from favourites" : "Added to favourites"))
})

const getFavorites = asyncHandler(async (req,res) => {
    const customer = await Customer.findOne({user: req.user?._id})

    if(!customer) {
        throw new ApiError(404, "Customer not found")
    }

    const favorites = await Customer.aggregate([
        { $match: { _id: customer._id } },

        // join with Product collection
        {
            $lookup: {
            from: "products",                // collection name
            localField: "favourites",
            foreignField: "_id",
            as: "favoriteProducts"
            }
        },

        // unwind array if you want each product separately
        { $unwind: "$favoriteProducts" },

        // join product's canteen
        {
            $lookup: {
            from: "canteens",
            localField: "favoriteProducts.canteen",
            foreignField: "_id",
            as: "favoriteProducts.canteen"
            }
        },

        // flatten canteen array
        { $unwind: "$favoriteProducts.canteen" },

        // project only necessary fields
        {
            $project: {
            _id: 0,
            "favoriteProducts._id": 1,
            "favoriteProducts.name": 1,
            "favoriteProducts.price": 1,
            "favoriteProducts.description": 1,
            "favoriteProducts.image": 1,
            "favoriteProducts.category": 1,
            "favoriteProducts.canteen._id": 1,
            "favoriteProducts.canteen.name": 1,
            "favoriteProducts.canteen.location": 1
            }
        }
        ]);

    return res
    .status(200)
    .json(new ApiResponse(200, favorites.map(f => f.favoriteProducts), "Favorites fetched successfully"));

})

export {
    getCustomer,
    updateCustomerProfile,
    manageFavourites,
    getFavorites 
}

import { isValidObjectId } from "mongoose";
import { Product } from "../models/product.model.js";
import {asyncHandler} from "../utils/asyncHandler.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {uploadOnCloudinary, deleteFromCloudinary} from "../utils/cloudinary.js"
import { Canteen } from "../models/canteen.model.js"
import { Staff } from "../models/staff.model.js";

const createProduct = asyncHandler(async(req,res) => {
    const {name, price, description, category, stock, isAvailable} = req.body

    if(!name || !price || !category){
        throw new ApiError(400, "Name, Price, Category is required")
    }
    
    const canteenId = req.user?.canteen || req.body.canteen;
    if (!canteenId) {
        throw new ApiError(400, "Canteen information is required");
    }

    if (req.user.role === "staff") {
        const staff = await Staff.findOne({ user: req.user._id });
        
        if (!staff || staff.canteen.toString() !== canteenId.toString()) {
            throw new ApiError(403, "Not authorized to create product in this canteen");
        }
    }

    const exist = await Product.findOne({name, canteen: canteenId})
    if(exist) {
        throw new ApiError(404, `Product having name: ${name} already exist`)
    }

    let image  = {} 
    if(req.file) {

        const imageUpload = await uploadOnCloudinary(req.file?.path)
        if(!imageUpload) {
            throw new ApiError(500, "Image upload failed")
        }
        image = {
            url: imageUpload.secure_url,
            public_Id: imageUpload.public_id
        }
    }


    const product = await Product.create({
        canteen: canteenId,
        name,
        description,
        price,
        category: category || "other",
        stock: stock || 0,
        image: image || "",
        isAvailable: isAvailable !== undefined ? isAvailable : true
    })
    await product.populate("canteen", "name location")

    await Canteen.findByIdAndUpdate(
        canteenId,
        { $push: { products: product._id } },
        { new: true }
    );

    return res
    .status(201)
    .json(new ApiResponse(201, product, "Product created successfully"));


})

const updateProduct = asyncHandler(async (req,res) => {
    const {name, price, description, category, stock} = req.body

    if([name, price, description, category, stock].every((field) => !field)){
        throw new ApiError(400, "Atleast 1 field is required to update")
    }

    const staff = await Staff.findOne({user: req.user?._id})
    if(!staff) {
        throw new ApiError(404, "Staff Profile not foud")
    }

    const {productId} = req.params
    if(!isValidObjectId(productId)) {
        throw new ApiError(400, "Invalid Id")
    }
    const product = await Product.findById(productId)
    if(!product) {
        throw new ApiError(404, "Product doesn't exist")
    }

    if(product.canteen.toString() !== staff.canteen.toString()){
        throw new ApiError(403, "Unauthorized to update this product")
    }

    if(name) product.name = name
    if(price) product.price = price
    if(description) product.description = description
    if(category) product.category = category
    if(stock) product.stock = stock

    if (req.file) {
        if (product.image?.public_id) {
        await deleteFromCloudinary(product.image.public_id);
        }

        const imageUpload = await uploadOnCloudinary(req.file?.path);
        if (!imageUpload) {
        throw new ApiError(500, "Image upload failed");
        }

        product.image = {
        url: imageUpload.secure_url,
        public_Id: imageUpload.public_id,
        };
    }

    await product.save()

    return res
    .status(201)
    .json(new ApiResponse(200, product, "Product updated successfully"))
})

const deleteProduct = asyncHandler(async (req,res) => {
    const {productId} = req.params
    if(!isValidObjectId(productId)) {
        throw new ApiError(404, "Invalid Id")
    }

    const product = await Product.findById(productId).populate("canteen");
    if (!product) {
        throw new ApiError(404, "Product not found");
    }

    const staff = await Staff.findOne({user: req.user?._id})
    if(!staff) {
        throw new ApiError(403, "Staff doesn't exist")
    }

    if (req.user.role !== "admin" && staff.canteen.toString() !== product.canteen._id.toString()){
        throw new ApiError(403, "You are not authorized to delete this product");
    }

    await Product.findByIdAndDelete(productId)

    return res
    .status(200)
    .json(new ApiResponse(200, {}, "Product deleted successfully"))
})

const toggleAvailability  = asyncHandler(async (req,res) => {
    const { productId } = req.params

    if(!isValidObjectId(productId)) {
        throw new ApiError(404, "Invalid Id")
    }
    
    const product = await Product.findById(productId)
    if(!product) {
        throw new ApiError(404, "Product doesn't exist")
    }

    product.isAvailable = !product.isAvailable

    await product.save()

    return res
    .status(200)
    .json(new ApiResponse(200, product, "Toggle availability successfully"))
})

const updateStock = asyncHandler(async (req, res) => {
    const { productId } = req.params;
    const { stock } = req.body;

    if (!isValidObjectId(productId)) {
        throw new ApiError(400, "Invalid product ID");
    }

    if (!stock || typeof stock !== "number" || stock < 0) {
        throw new ApiError(400, "Stock must be a non-negative number");
    }

    const product = await Product.findById(productId);

        if (!product) {
        throw new ApiError(404, "Product not found");
    }

    product.stock = stock
    product.isAvailable = stock > 0

    await product.save()

    return res
    .status(200)
    .json(new ApiResponse(200, product, "Product stock updated successfully"));
});

// Customer-side

const getAllProducts = asyncHandler(async(req,res) => {
    // const { category, availableOnly } = req.query;

    // if(!category && !availableOnly) {
    //     throw new ApiError(404, "both fields are arequired")
    // }

    // const filter = {};

    // if (category) {
    //     filter.category = category;
    // }

    // if (availableOnly === "true") {
    //     filter.isAvailable = true;
    //     filter.stock = { $gt: 0 };
    // }

    // const products = await Product.find(filter).populate("canteen", "name location");
    const products = await Product.find().populate("canteen", "name location")

    if (!products || products.length === 0) {
        throw new ApiError(404, "No products found");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, products, "Products fetched successfully"));
})

const getProductById = asyncHandler(async(req,res) => {
    const {productId} = req.params

    if(!isValidObjectId(productId)) {
        throw new ApiError(400, "Invalid Id")
    }

    const product = await Product.findById(productId)
    .populate("canteen", "name location")

    if(!product){
        throw new ApiError(404, "No product found")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, product, "Product fetched successfully"))
})

const getProductByCanteen = asyncHandler(async(req,res) => {
    const { canteenId } = req.params
    if(!isValidObjectId(canteenId)) {
        throw new ApiError(400, "Invalid ID")
    }

    const products = await Product.find({canteen: canteenId})

    if(!products || products.length === 0) {
        throw new ApiError(404, "No products found")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, products, "Products fetched Successfully"))
})

const getProductByCategory = asyncHandler(async(req,res) => {
    const {category} = req.query

    if(!category || category.trim() === "") {
        throw new ApiError(404, "Category is required")
    }

    const products = await Product.find({category})
    if(!products || products.length === 0){
        throw new ApiError(404, "Product not found")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, products, "Products fetched successfully"))
})

export{
    createProduct,
    updateProduct,
    deleteProduct,
    toggleAvailability,
    updateStock,
    getAllProducts,
    getProductById,
    getProductByCanteen,
    getProductByCategory
}
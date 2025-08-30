import { isValidObjectId } from "mongoose";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { deleteFromCloudinary, uploadOnCloudinary } from "../utils/cloudinary.js";
import { Customer } from "../models/customer.model.js";
import { Staff } from "../models/staff.model.js";
import jwt from "jsonwebtoken"

const generateAccessAndRefreshTokens = async(userId) => {
    try {
         const user = await User.findById(userId)

        if (!user) {
            throw new ApiError(404, "User not found");
        }
        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken()
        user.refreshToken = refreshToken // To save refresh token in database

        await user.save({validateBeforeSave: false})
        return {accessToken, refreshToken}

    } catch (error) {
        console.error("Token generation error:", error);
        throw new ApiError(500, "Something Went Wrong while generating access and refresh token");
    }
}

const registerUser = asyncHandler(async(req,res) => {
    const { username, fullname, phone, email, password, role, ...rest } = req.body

    if(!username && !fullname && !phone && !email && !password && !role){
        throw new ApiError(400, "All field are required")
    }

    const exist = await User.findOne({
        $or: [{email}, {username}]
    })

    if(exist) {
        throw new ApiError(404, "User with this email or username already exist")
    }

    const avatarlocalPath = req.files?.avatar[0]?.path;
    const avatar = await uploadOnCloudinary(avatarlocalPath)

    const user = await User.create({
        username,
        fullname,
        phone,
        email,
        password,
        role,
        avatar: avatar?.url || ""
    })

    if (role === "customer") {
    const { type, rollNo, department, semester, section, designation, facultyId, hostel } = rest;

    
    if (!type || !["student", "faculty"].includes(type)) {
        throw new ApiError(400, "Customer type (student/faculty) is required");
    }
    
    if(type === "student"){
        if(!rollNo){
            throw new ApiError(404, " roll no is required")
        }
        await Customer.create({
        user: user._id,
        type,
        rollNo,
        department,
        semester,
        section,
        hostel,
    });
    }   

    if(type === "faculty"){
        if(!facultyId){
            throw new ApiError(404, " faculty ID no is required")
        }
        await Customer.create({
        user: user._id,
        type,
        department,
        designation,
        facultyId,
        });
    }
    }       

    if (role === "staff") {
        const { staffId, shift, position } = rest;

        if (!staffId || !shift || !position) {
        throw new ApiError(400, "StaffId, shift, and position are required for staff");
        }

        await Staff.create({
        user: user._id,
        staffId: rest.staffId,
        shift: rest.shift,
        position: rest.position,
        });
    }

    const createdUser = await User.findById(user?._id).select(
        "-password -refreshToken"
    )

    return res
    .status(201)
    .json(new ApiResponse(201, createdUser, "User created successfully")) 

})

const loginUser = asyncHandler(async(req,res) => {
    const {email, username, password} = req.body

    if([email,username].every((field) => !field || field.trim() === "")){
        throw new ApiError(400,"Email or username is required")
    }
    if(password.trim() === "" || !password){
        throw new ApiError(400, "Password is required")
    }

    const user = await User.findOne({
        $or: [{email}, {username}]
    })
    if(!user) {
        throw new ApiError(404, "User with this email id or username doesn't exist")
    }

    const valid = await user.isPasswordCorrect(password)

    if(!valid){
        throw new ApiError(404, "Password is incorrect")
    }

    const {accessToken, refreshToken} = await generateAccessAndRefreshTokens(user?._id)
    if(!accessToken || !refreshToken){
        throw new ApiError(400, "AccessToken or RefreshToken doesn't extracted properly")
    }

    const loggedInUser = await User.findById(user._id).select("-password -refreshToken")

    const options = {
        httpOnly: true,
        secure: true
    }

    return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(new ApiResponse(200, loggedInUser, "User loggedIn successfully "))


})

const updateUser = asyncHandler(async(req,res) => {
    const{ fullname, phone} = req.body

    // if([fullname, phone].every((field) => !field || field.trim() === "")){
    //     throw new ApiError(400,"All fields are required")
    // }

    if (!fullname && !phone && !req.file) throw new ApiError(400, "No fields to update");

    const user = await User.findById(req.user?._id)
    if(!user) {
        throw new ApiError(404, "User doesn't exist")
    }


    let avatar;
    const avatarlocalPath = req.files?.avatar?.[0]?.path || req.file?.path;

    if (avatarlocalPath) {
        if (user.avatar) {
            const extractPublicId = (url) => {
                const parts = url.split("/");
                const lastPart = parts[parts.length - 1];
                return lastPart.split(".")[0];
            };

            const oldPublicId = extractPublicId(user.avatar);
            await deleteFromCloudinary(oldPublicId);
        }

        avatar = await uploadOnCloudinary(avatarlocalPath);
        if (!avatar?.url) {
            throw new ApiError(400, "Error while uploading avatar");
        }
    }

    const updateData = {};
    // if (username) updateData.username = username.trim();
    if (fullname) updateData.fullname = fullname.trim();
    if (phone) updateData.phone = phone.trim();
    if (avatar) updateData.avatar = avatar.url;

    const updatedUser = await User.findByIdAndUpdate(
        req.user?._id,
        updateData,
        { new: true }
    ).select("-password -refreshToken");

    return res
    .status(200)
    .json(new ApiResponse(200, updatedUser, "User updated successfully"))
})

const logoutUser = asyncHandler(async(req,res) => {
    await User.findByIdAndUpdate(
        req.user._id, {
            $unset: {
                refreshToken: 1
            }
        },{new: true}
    )

    const options = {
        httpOnly: true,
        secure: true
    }

    return res.status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User Logged Out"))
})

const changePassword = asyncHandler(async(req,res) => {
    const {oldPassword, newPassword} = req.body

    if([oldPassword, newPassword].some((field) => !field || field.trim() === "")){
        throw new ApiError(400, "Both fields are required")
    }

    const user = await User.findById(req.user?._id)
    if(!user) {
        throw new ApiError(404, "User doesn't exist")
    }

        const isPasswordCorrect = await user.isPasswordCorrect(oldPassword)

    if(!isPasswordCorrect) {
        throw new ApiError(404, "Invalid Old Password")
    }

    user.password = newPassword

    await user.save({validateBeforeSave: false})

    return res
    .status(200)
    .json(new ApiResponse(200, user.fullname,"Password changed successfully"))

})

const refreshAccessToken = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken

    if (!incomingRefreshToken) {
        throw new ApiError(401, "unauthorized request")
    }

    try {
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        )
        const user = await User.findById(decodedToken?._id)
    
        if(!user) {
            throw new ApiError(401, "Invalid Refresh Token")
        }
    
        if (incomingRefreshToken !== user?.refreshToken) {
            throw new ApiError(401, "Refresh Token is expired or used")
        }
    
        const options = {
            httpOnly: true,
            secure: true
        }
    
        const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id)
    
        return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(200, {accessToken, refreshToken}, "Access Token Refreshed")
        )
    } catch (error) {
        throw new ApiError(401, error?.message || "Invalid Referesh token")
    }
})

const getCurrentUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select("-password -refreshToken").lean()
    if(!user) {
        throw new ApiError(404, "Error while finding User")
    }

    let profile = null;

    if (user.role === "customer") {
        profile = await Customer.findOne({ user: user._id }).lean();
    }

    if (user.role === "staff") {
        profile = await Staff.findOne({ user: user._id }).lean();
    }

    if(!profile){
        throw new ApiError(404, "Role profile is not fetched")
    }

    return res
        .status(200)
        .json(new ApiResponse(200, { ...user, profile }, "Fetched current user"));
});


const deleteAccount = asyncHandler(async (req,res) => {
    const user = await User.findById(req.user?._id);
    if (!user) {
        throw new ApiError(404, "User not found");
    }

    const customer = await Customer.findOne({user: req.user?._id})
    if(!customer) {
        throw new ApiError(404, "Customer doesn't exist")
    }

    if (user.avatar) {
        const extractPublicId = (url) => {
        const parts = url.split("/");
        const lastPart = parts[parts.length - 1];
        return lastPart.split(".")[0];
        };

        const publicId = extractPublicId(user.avatar);
        await deleteFromCloudinary(publicId);
    }

    if (customer.type === "student") await Customer.deleteOne({ user: user._id, type: "student" });
    if (customer.type === "faculty") await Customer.deleteOne({ user: user._id, type: "faculty" });
    if (user.role === "staff") await Staff.deleteOne({ user: user._id });
    
    const deleted = await User.findByIdAndDelete(req.user?._id)



    const options = {
        httpOnly: true,
        secure: true
    }

    return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User deleted successfully"))
})

export {
    registerUser,
    loginUser,
    logoutUser,
    updateUser,
    changePassword,
    refreshAccessToken,
    getCurrentUser,
    deleteAccount
}
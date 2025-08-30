import { isValidObjectId } from "mongoose";
import { Staff } from "../models/staff.model.js";
import { Canteen } from "../models/canteen.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const assignStaffToCanteen = asyncHandler(async (req, res) => { //admin-side
  const { staffId, canteenId, products } = req.body;

  if (!staffId || !canteenId) {
    throw new ApiError(400, "StaffId and canteenId are required");
  }

  if (!isValidObjectId(canteenId)) {
    throw new ApiError(400, "StaffId or canteenId is Invalid");
  }

  const staff = await Staff.findOne({ staffId });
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

const updateStaff = asyncHandler(async(req,res) => {
    const {shift, position} = req.body
    if([shift, position].every((field) => !field || field.trim() === "")){
        throw new ApiError(404, "Atleast 1 field is required")
    }

    const {staffId} = req.params
    if(!isValidObjectId(Id)){
        throw new ApiError(400, "Invalid staffId")
    }

    const staff = await Staff.findById(Id)
    if(!staff) {
        throw new ApiError(400, "Staff member having this Id doesn't exist") 
    }

    if(staff.user.toString() !== req.user?._id.toString()) {
        throw new ApiError(400, "You ca only update your own profile")
    }

    if(shift) staff.shift = shift
    if(position) staff.position  =position

    await staff.save()

    return res
    .status(200)
    .json(new ApiResponse(200, staff, "Staff profile updated successfully"))
})

const getStaffById = asyncHandler(async (req,res) => {
    const {staffId} = req.params
    if(!isValidObjectId(id)) {
        throw new ApiError(400, "Invalid Id")
    }

    const staff = await Staff.findById(id)
    .populate("user", "username email phone")
    .populate("canteen", "name location")
    .populate("products", "name description price")

    if(!staff) {
        throw new ApiError(404, "Staff having this staff Id doesn't exist")
    }

    if(staff.user._id.toString() !== req.user?._id.toString()) {
        throw new ApiError(404, "You can view only your profile")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, staff, "Staff profile fetched successfully"))
})

const deleteOwnProfile = asyncHandler(async (req,res) => {
    const {staffId} = req.params
    if(!isValidObjectId(id)) {
        throw new ApiError(404, "Invalid Id")
    }

    const staff = await Staff.findById(id)
    if(!staff) {
        throw new ApiError(404, "Staff member having this id doesn't exist")
    }

    if(staff.user.toString() !== req.user._id.toString()) {
        throw new ApiError(404, "Can only delete your own Profile")
    }

    const deleted = await Staff.deleteOne({staffId: staff.staffId})

    return res
    .status(200)
    .json(new ApiResponse(200, {}, "Staff Profile deleted successfully"))
})

const getMyOrders = asyncHandler(async(req,res) => {
    const staff = await Staff.findOne({user: req.user?._id})
    .populate({
        path: "handleOrders",
        populate: [
            {
                path: "customer",
                select: "username email phone"
            },
            {
                path: "products.product",
                select: "name price"
            }        
        ]
    })
    

    if(!staff) {
        throw new ApiError(404, "Staff profile not found")
    }

    if(!staff.handleOrders || staff.handleOrders.length === 0) {
        throw new ApiError(404, "No orders for this staff member")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, staff.handleOrders, "Your orders fetched suucessfully"))

})

export {
    assignStaffToCanteen,
    updateStaff,
    getMyOrders,
    getStaffById,
    deleteOwnProfile
}


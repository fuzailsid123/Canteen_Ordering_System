import mongoose from "mongoose";

const studentSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    type: {
        type: String,
        enum: ["student", "faculty"],
        required: true
    },
    rollNo: {
        type: String,
        unique: true,
        trim: true,
        sparse: true
    },
    department: {
        type: String,
        required: true
    },
    semester: {
        type: Number,
        trim: true,
    },
    section: {
        type: String,
    },

    hostel: String,

    favourites: [
        { type: mongoose.Schema.Types.ObjectId,
          ref: "Product"
        }
    ],
    designation: {
        type: String,
    },
    facultyId: {
        type: String,
        unique: true,
        trim: true,
        sparse: true
    }
}, {timestamps: true})


export const Customer = mongoose.model("Customer", studentSchema)


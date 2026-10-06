import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      // Stores the bcrypt hash, which is always 60 characters. The length rule for the
      // password itself (8 to 72) lives in registerUser, before hashing.
      required: [true, "Password is required"],
    },
    profile: {
      studentName: { type: String, default: "" },
      university: { type: String, default: "" },
      collegeName: { type: String, default: "" },
      degree: { type: String, default: "" },
      branch: { type: String, default: "" },
      passingYear: { type: String, default: "" },
      collegeGPA: { type: String, default: "" },
      school10: { type: String, default: "" },
      percentage10: { type: String, default: "" },
      school12: { type: String, default: "" },
      percentage12: { type: String, default: "" },
      skills: [{ type: String }],
      hobbies: [{ type: String }],
      resumeUrl: { type: String, default: "" },
    }
  },
  {
    timestamps: true,
  },
);

const User = mongoose.model("User", userSchema);

export default User;

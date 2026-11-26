import mongoose from "mongoose";

const resumeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    content: {
      type: String,
      required: true,
    },

    template: {
      type: String,
      default: "Modern",
    },

    title: {
      type: String,
      default: "Untitled Resume",
    },
  },
  { timestamps: true }
);

const Resume =
  mongoose.models.Resume ||
  mongoose.model("Resume", resumeSchema);

export default Resume;
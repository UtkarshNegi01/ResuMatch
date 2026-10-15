import mongoose from "mongoose";

const analysisSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    result: Object,
  },
  { timestamps: true }
);

const Analysis =
  mongoose.models.Analysis ||
  mongoose.model("Analysis", analysisSchema);
export default Analysis;
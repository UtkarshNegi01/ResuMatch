import mongoose from "mongoose";
import Resume from "../models/Resume.model.js";

// Every query below is scoped to the logged-in user. A resume that belongs to someone else
// is reported as "not found", exactly like one that does not exist.
const notFound = (res) => res.status(404).json({ message: "Resume not found" });
const validId = (id) => mongoose.isValidObjectId(id);

// ✅ SAVE RESUME
export const saveResume = async (req, res) => {
  try {
    const { content, template } = req.body ?? {};

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({ message: "Content is required" });
    }

    const resume = await Resume.create({
      userId: req.user._id,
      content,
      template: typeof template === "string" ? template : undefined,
    });

    res.status(201).json({
      success: true,
      resume,
    });
  } catch (error) {
    console.error("SAVE RESUME ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ✅ GET USER RESUMES (FOR HISTORY)
export const getUserResumes = async (req, res) => {
  try {
    const resumes = await Resume.find({ userId: req.user._id }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      resumes,
    });
  } catch (error) {
    console.error("LIST RESUMES ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ✅ GET SINGLE RESUME (EDIT AGAIN)
export const getSingleResume = async (req, res) => {
  try {
    if (!validId(req.params.id)) return notFound(res);

    const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
    if (!resume) return notFound(res);

    res.status(200).json({
      success: true,
      resume,
    });
  } catch (error) {
    console.error("GET RESUME ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ✅ UPDATE RESUME
export const updateResume = async (req, res) => {
  try {
    if (!validId(req.params.id)) return notFound(res);

    const { content } = req.body ?? {};
    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({ message: "Content is required" });
    }

    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { content },
      { new: true }
    );
    if (!resume) return notFound(res);

    res.status(200).json({
      success: true,
      resume,
    });
  } catch (error) {
    console.error("UPDATE RESUME ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ✅ DELETE RESUME
export const deleteResume = async (req, res) => {
  try {
    if (!validId(req.params.id)) return notFound(res);

    const resume = await Resume.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!resume) return notFound(res);

    res.status(200).json({
      success: true,
      message: "Deleted successfully",
    });
  } catch (error) {
    console.error("DELETE RESUME ERROR:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

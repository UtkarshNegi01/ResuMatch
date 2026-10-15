import express from "express";
import upload from '../middleware/Upload.js';
import analyzeResume, { getUserAnalysis } from '../controllers/analysis.controller.js'
import Analysis from "../models/Analysis.model.js";
import authMiddleware from "../middleware/AuthMiddleware.js";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";

const router = express.Router();

// Every scan runs the embedding model and a paid Groq call, so cap scans per account.
// Keyed by user id (the route is behind authMiddleware), so people sharing one network
// do not use up each other's allowance.
export const analyzeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.ANALYZE_LIMIT_PER_HOUR) || 20,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "You have run a lot of scans this hour. Try again later." },
});

// The limiter runs before the upload, so a blocked request is not read into memory.
router.post("/analyze", authMiddleware, analyzeLimiter, upload.single("resume"), analyzeResume);
router.get("/user", authMiddleware, getUserAnalysis);

// Only the owner can read a report. A report that is not yours looks the same as one
// that does not exist, so ids cannot be probed.
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Not found" });
    }

    const analysis = await Analysis.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!analysis) {
      return res.status(404).json({ error: "Not found" });
    }

    res.json(analysis.result);
  } catch (err) {
    console.error("FETCH ANALYSIS ERROR:", err);
    res.status(500).json({ error: "Failed to fetch analysis" });
  }
});

export default router;
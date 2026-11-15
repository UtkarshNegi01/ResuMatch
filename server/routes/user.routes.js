import express from "express";
import authMiddleware from '../middleware/AuthMiddleware.js';
import { getUserProfile, updateUserProfile, getMyResumeFile } from '../controllers/user.controller.js';
import upload from "../middleware/UploadMiddleware.js";

const router = express.Router();

router.get("/profileGet", authMiddleware, getUserProfile);
router.get("/resume", authMiddleware, getMyResumeFile);
router.put("/profile", authMiddleware, upload.single("resume"), updateUserProfile);

export default router;
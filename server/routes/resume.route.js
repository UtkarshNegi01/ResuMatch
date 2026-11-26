import express from "express";
import authMiddleware from "../middleware/AuthMiddleware.js";

import {
  saveResume,
  getUserResumes,
  getSingleResume,
  updateResume,
  deleteResume,
} from "../controllers/resume.controller.js";
import { getResumePrefill } from "../controllers/prefill.controller.js";

const router = express.Router();

// DATA TO PRE-FILL A TEMPLATE (account + uploaded resume). Must come before "/:id".
router.get("/prefill", authMiddleware, getResumePrefill);

// SAVE
router.post("/save", authMiddleware, saveResume);

// GET ALL
router.get("/user", authMiddleware, getUserResumes);

// GET ONE
router.get("/:id", authMiddleware, getSingleResume);

// UPDATE
router.put("/:id", authMiddleware, updateResume);

// DELETE
router.delete("/:id", authMiddleware, deleteResume);

export default router;
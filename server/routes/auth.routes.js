import express from "express";
const router = express.Router();

import {
  registerUser,
  loginUser,
  checkAuth,
  logoutUser,
  getCurrentUser,
} from "../controllers/auth.controller.js";
import authMiddleware from "../middleware/AuthMiddleware.js";
import rateLimit from "express-rate-limit";

// Slow down password guessing and sign-up spam (per IP).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true, // only failed attempts count
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again in a few minutes." },
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many sign-ups from this address. Try again later." },
});

router.post("/register", registerLimiter, registerUser);
router.post("/login", loginLimiter, loginUser);
router.get("/checkAuth", authMiddleware, checkAuth);
router.post("/logout", logoutUser);
router.get("/me", authMiddleware, getCurrentUser);

export default router;
import User from "../models/User.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The login token lives in an httpOnly cookie, so page JavaScript (and therefore any XSS
// bug) can never read it. SameSite=Lax is right when the site and API share a domain;
// for a front end and API on different sites set COOKIE_SAMESITE=none (needs HTTPS).
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = () => {
  const sameSite = (process.env.COOKIE_SAMESITE || "lax").toLowerCase();
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || sameSite === "none",
    sameSite,
    path: "/",
  };
};

// 🔐 Generate JWT
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

// ✅ REGISTER
export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body ?? {};

    // Only plain strings are accepted. An object such as { "$ne": null } would otherwise
    // be passed straight into the Mongo query (NoSQL injection).
    if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Name, email and password are required" });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || cleanName.length > 100) {
      return res.status(400).json({ message: "Please enter your name" });
    }
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }
    // bcrypt only reads the first 72 bytes, so longer passwords are not safer.
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: "Password must be 8 to 72 characters" });
    }

    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(400).json({
        message: "User already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
    });

    res.status(201).json({
      message: "User registered successfully",
    });
  } catch (error) {
    // Two sign-ups racing past the check above hit the unique index.
    if (error?.code === 11000) {
      return res.status(409).json({ message: "User already exists" });
    }
    console.error("REGISTER ERROR:", error);
    res.status(500).json({
      message: "Server error",
    });
  }
};

// ✅ LOGIN
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(401).json({
        message: "Invalid credentials",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid credentials",
      });
    }

    const token = generateToken(user._id);

    res.cookie("token", token, { ...cookieOptions(), maxAge: SEVEN_DAYS });
    res.status(200).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);
    res.status(500).json({
      message: "Server error",
    });
  }
};

// ✅ CHECK AUTH
export const checkAuth = async (req, res) => {
  res.status(200).json({
    user: req.user,
  });
};

// ✅ LOGOUT (clears the cookie; the browser cannot do that itself because it is httpOnly)
export const logoutUser = async (req, res) => {
  res.clearCookie("token", cookieOptions());
  res.status(200).json({
    message: "Logged out successfully",
  });
};

// ✅ GET CURRENT USER
export const getCurrentUser = async (req, res) => {
  res.status(200).json({
    user: req.user,
  });
};

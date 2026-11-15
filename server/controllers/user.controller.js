import User from '../models/User.model.js';
import { resolveUploadedFile } from '../middleware/UploadMiddleware.js';

// GET USER PROFILE
export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      profile: {
        studentName: user.profile?.studentName || "",
        university: user.profile?.university || "",
        collegeName: user.profile?.collegeName || "",
        degree: user.profile?.degree || "",
        branch: user.profile?.branch || "",
        passingYear: user.profile?.passingYear || "",
        collegeGPA: user.profile?.collegeGPA || "",
        school10: user.profile?.school10 || "",
        percentage10: user.profile?.percentage10 || "",
        school12: user.profile?.school12 || "",
        percentage12: user.profile?.percentage12 || "",
        skills: user.profile?.skills || [],
        hobbies: user.profile?.hobbies || [],
        resumeUrl: user.profile?.resumeUrl || "",
      },
    });
  } catch (error) {
    console.log("GET PROFILE ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// DOWNLOAD / VIEW OWN RESUME FILE (only the owner can fetch it)
export const getMyResumeFile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const stored = user?.profile?.resumeUrl;
    if (!stored) return res.status(404).json({ message: "No resume uploaded" });

    const file = resolveUploadedFile(stored);
    if (!file) return res.status(404).json({ message: "Resume file not found" });

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(file);
  } catch (error) {
    console.error("GET RESUME FILE ERROR:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// UPDATE USER PROFILE
export const updateUserProfile = async (req, res) => {
  try {
    const body = req.body ?? {};
    const textFields = [
      "studentName", "university", "collegeName", "degree", "branch", "passingYear",
      "collegeGPA", "school10", "percentage10", "school12", "percentage12",
    ];

    // Set each field by its own path. This keeps every other profile value (including the
    // resume link) and never spreads a database document into a new object.
    const update = {};
    for (const key of textFields) {
      if (typeof body[key] === "string") update[`profile.${key}`] = body[key].trim();
    }
    const toList = (v) =>
      v.split(",").map((s) => s.trim()).filter(Boolean);
    if (typeof body.skills === "string") update["profile.skills"] = toList(body.skills);
    if (typeof body.hobbies === "string") update["profile.hobbies"] = toList(body.hobbies);
    if (req.file) update["profile.resumeUrl"] = `/uploads/${req.file.filename}`;

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: update },
      { new: true }
    ).select("-password");

    // Only the profile goes back to the browser, never the account record.
    res.status(200).json({ success: true, profile: updatedUser.profile });
  } catch (error) {
    console.error("UPDATE PROFILE ERROR:", error);
    res.status(500).json({ message: "Server error" });
  }
};

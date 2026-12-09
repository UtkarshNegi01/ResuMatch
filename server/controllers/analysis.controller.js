import FormData from "form-data";
import Analysis from "../models/Analysis.model.js";
import { postToPython, isPythonMisrouted } from "../services/pythonApi.js";

const analyzeResume = async (req, res) => {
  try {
    const file = req.file;
    const { job_description, job_title } = req.body;

    if (!file) {
      return res.status(400).json({ error: "Resume file required" });
    }

    if (!job_description || !job_description.trim()) {
      return res.status(400).json({ error: "Job description required" });
    }

    // 🔥 Prepare form data for FastAPI
    const formData = new FormData();
    formData.append("resume", file.buffer, file.originalname);
    formData.append("job_description", job_description);
    formData.append("job_title", job_title || "Software Engineer");

    // 🔥 Call FastAPI. The first scan after a restart loads the models, so the timeout
    // (PYTHON_API_TIMEOUT_MS) is generous, but a scan never hangs forever.
    const response = await postToPython("/analyze", formData);

    const result = response.data;

    // ❗ Handle FastAPI error structure
    if (!result.success) {
      return res.status(400).json({
        error: result.message || "Analysis failed",
      });
    }

    // 🔥 Save in DB
    const saved = await Analysis.create({
      user: req.user._id,
      result: result.data,
    });

    // 🔥 Send CLEAN response to frontend
    res.json({
      success: true,
      analysisId: saved._id,
      data: result.data,
    });

  } catch (err) {
    console.error("ANALYSIS ERROR:", err.message);

    // FastAPI explains what was wrong (for example "Job description is too short").
    // Pass that through with its own status instead of a blanket 500.
    const status = err.response?.status;
    const detail = err.response?.data?.detail;

    // 401/403 from Python means INTERNAL_API_KEY differs between the two .env files. That is
    // a server setup problem, not the user's login, so do not send it on as a 401.
    if (status === 401 || status === 403) {
      console.error("Python API rejected the INTERNAL_API_KEY. Check both .env files.");
      return res.status(500).json({ error: "Analysis failed" });
    }
    if (isPythonMisrouted(err)) {
      return res.status(502).json({ error: "The analysis service is not reachable. Please try again later." });
    }
    if (status && status < 500 && detail) {
      return res.status(status).json({ error: String(detail) });
    }
    if (err.code === "ECONNABORTED") {
      return res.status(504).json({ error: "The scan took too long. Please try again." });
    }
    if (err.code === "ECONNREFUSED") {
      return res.status(503).json({ error: "The analysis service is not running. Try again shortly." });
    }

    // Internal details stay in the server log; the browser gets a plain message.
    res.status(500).json({ error: "Analysis failed" });
  }
};

// GET all analysis for logged-in user
export const getUserAnalysis = async (req, res) => {
  try {
    const user = req.user._id;

    const analysis = await Analysis
      .find({ user })                  // 🔥 must match your schema field
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      analysis,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};


export default analyzeResume;
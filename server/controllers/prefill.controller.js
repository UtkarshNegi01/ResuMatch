import fs from "fs";
import path from "path";
import FormData from "form-data";
import { resolveUploadedFile } from "../middleware/UploadMiddleware.js";
import { postToPython, isPythonMisrouted } from "../services/pythonApi.js";

const PARSE_TIMEOUT_MS = 30_000;

// The account fields the templates can use. Name and email come from the login account.
const accountData = (user) => {
  const p = user.profile || {};
  return {
    name: p.studentName || user.name || "",
    email: user.email || "",
    university: p.university || "",
    collegeName: p.collegeName || "",
    degree: p.degree || "",
    branch: p.branch || "",
    passingYear: p.passingYear || "",
    collegeGPA: p.collegeGPA || "",
    school10: p.school10 || "",
    percentage10: p.percentage10 || "",
    school12: p.school12 || "",
    percentage12: p.percentage12 || "",
    skills: p.skills || [],
    hobbies: p.hobbies || [],
  };
};

// Why the resume could not be used, in words the user can act on.
const parseFailure = (err) => {
  const status = err.response?.status;
  const detail = err.response?.data?.detail;
  if (status === 401 || status === 403) {
    console.error("Python API rejected the INTERNAL_API_KEY. Check both .env files.");
    return "Your resume could not be read right now, so only your account details were used.";
  }
  if (isPythonMisrouted(err)) {
    return "The resume reader is not reachable, so only your account details were used.";
  }
  if (status && status < 500 && detail) return `Your resume could not be read: ${detail}`;
  if (err.code === "ECONNREFUSED") {
    return "The resume reader is not running, so only your account details were used.";
  }
  if (err.code === "ECONNABORTED") {
    return "Reading your resume took too long, so only your account details were used.";
  }
  return "Your resume could not be read, so only your account details were used.";
};

/**
 * Everything the template editor pre-fills from, for an already loaded user.
 * `parse` reads a resume file and resolves to the Python service's data; it is a parameter
 * so this can be tested without the Python service.
 */
export const buildPrefill = async (user, parse = parseResumeFile) => {
  const result = { account: accountData(user), resume: null, resumeStatus: "none", resumeMessage: "" };

  if (!user.profile?.resumeUrl) {
    result.resumeMessage = "No resume uploaded yet. Upload one on the Account page to fill in your experience and projects.";
    return result;
  }

  const file = resolveUploadedFile(user.profile.resumeUrl);
  if (!file) {
    result.resumeStatus = "failed";
    result.resumeMessage = "Your uploaded resume file could not be found. Upload it again on the Account page.";
    return result;
  }

  try {
    result.resume = await parse(file);
    result.resumeStatus = "parsed";
  } catch (err) {
    console.error("RESUME PARSE ERROR:", err.message);
    result.resumeStatus = "failed";
    result.resumeMessage = parseFailure(err);
  }
  return result;
};

const parseResumeFile = async (file) => {
  const form = new FormData();
  form.append("resume", fs.createReadStream(file), path.basename(file));
  const response = await postToPython("/parse", form, { timeout: PARSE_TIMEOUT_MS });
  return response.data.data;
};

// GET /api/resume/prefill
export const getResumePrefill = async (req, res) => {
  try {
    res.status(200).json({ success: true, ...(await buildPrefill(req.user)) });
  } catch (error) {
    console.error("PREFILL ERROR:", error);
    res.status(500).json({ message: "Server error" });
  }
};

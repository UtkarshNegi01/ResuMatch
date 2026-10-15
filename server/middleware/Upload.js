import multer from "multer";
import { badUpload } from "./ErrorHandler.js";

// Resumes sent for analysis are kept in memory and forwarded to the Python API.
const storage = multer.memoryStorage();

// The analyser only reads PDFs, so stop anything else here with a clear message.
const fileFilter = (req, file, cb) => {
  const isPdf =
    file.mimetype === "application/pdf" || (file.originalname || "").toLowerCase().endsWith(".pdf");
  if (isPdf) cb(null, true);
  else cb(badUpload("Only PDF files can be analysed"), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

export default upload;

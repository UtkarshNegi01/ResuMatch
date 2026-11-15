import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { badUpload } from "./ErrorHandler.js";

// Absolute, so uploads land in server/uploads no matter where the server is started from.
export const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/**
 * Full path of a stored upload, or null if it does not exist. Only the file name of the
 * stored value is used and the path is rebuilt inside UPLOAD_DIR, so a bad value in the
 * database can never point outside the uploads folder.
 */
export const resolveUploadedFile = (stored) => {
  if (!stored || typeof stored !== "string") return null;
  const file = path.join(UPLOAD_DIR, path.basename(stored));
  if (!file.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(file)) return null;
  return file;
};

const EXT_BY_MIME = {
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};

// storage config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  // Random name + extension chosen by us. The client's filename is never used, so stored
  // files cannot be guessed from a timestamp and cannot carry a path or odd extension.
  filename: (req, file, cb) => cb(null, crypto.randomUUID() + EXT_BY_MIME[file.mimetype]),
});

// file filter
const fileFilter = (req, file, cb) => {
  if (EXT_BY_MIME[file.mimetype]) {
    cb(null, true);
  } else {
    cb(badUpload("Only PDF & DOCX allowed"), false);
  }
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

export default upload;

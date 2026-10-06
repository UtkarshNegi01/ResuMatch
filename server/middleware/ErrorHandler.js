import multer from "multer";

// Last stop for errors thrown by middleware (uploads, JSON parsing, ...). Without this,
// Express answers with an HTML 500 page and the browser can only say "something failed".
// Every response here is JSON with both `error` and `message`, because different pages
// read different keys.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const send = (status, message) => res.status(status).json({ error: message, message });

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") return send(413, "File is too large. The limit is 5 MB.");
    return send(400, "Upload failed. Send one file in the resume field.");
  }

  // Errors we raise on purpose (bad file type) and body-parser errors (bad JSON, body too
  // large) carry a 4xx status and a message that is safe to show.
  const status = err.status || err.statusCode;
  if (status >= 400 && status < 500) {
    return send(status, err.expose === false ? "Bad request" : err.message);
  }

  console.error("UNHANDLED ERROR:", err);
  return send(500, "Server error");
};

// For file filters: a 400 error whose message is meant for the user.
export const badUpload = (message) => Object.assign(new Error(message), { status: 400, expose: true });

export default errorHandler;

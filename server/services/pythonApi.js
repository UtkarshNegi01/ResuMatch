import axios from "axios";

// The Python service's address. Trailing slashes are dropped: "https://x.onrender.com/"
// would otherwise produce "//analyze", which FastAPI answers with 404 Not Found.
const pythonBaseUrl = () =>
  (process.env.PYTHON_API_URL || "http://localhost:8000").trim().replace(/\/+$/, "");

// One place for how this server calls the Python service (address, shared key, limits).
export const postToPython = (path, formData, { timeout } = {}) =>
  axios.post(`${pythonBaseUrl()}${path}`, formData, {
    headers: {
      ...formData.getHeaders(),
      // Optional shared secret so only this server can call the Python service.
      ...(process.env.INTERNAL_API_KEY && { "x-api-key": process.env.INTERNAL_API_KEY }),
    },
    maxBodyLength: Infinity, // file uploads
    timeout: timeout ?? (Number(process.env.PYTHON_API_TIMEOUT_MS) || 120_000),
  });

// A 404 or 405 from the Python service means PYTHON_API_URL points at the wrong place
// (a wrong host, or a path such as /analyze included in the URL). That is a server setup
// problem: log it clearly and do not pass the 404 on to the browser.
export const isPythonMisrouted = (err) => {
  const status = err.response?.status;
  if (status !== 404 && status !== 405) return false;
  console.error(
    `Python API answered ${status} for ${err.config?.url}. ` +
      "Check PYTHON_API_URL on the Node server: it must be the Python service's base URL only."
  );
  return true;
};

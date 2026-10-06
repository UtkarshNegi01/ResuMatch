import mongoose from "mongoose";

// Resolves once the database is reachable. Rejects if MONGO_URL is missing or the
// first connection fails, so the server can stop instead of running without a database.
const dbConnect = async () => {
  if (!process.env.MONGO_URL) {
    throw new Error("MONGO_URL is not set. Add it to server/.env.");
  }

  await mongoose.connect(process.env.MONGO_URL, {
    dbName: process.env.MONGO_DB_NAME || "Analyser",
    serverSelectionTimeoutMS: 10_000,
  });
  console.log("Database connected");

  // After startup, mongoose reconnects by itself; these keep drops visible in the logs.
  mongoose.connection.on("disconnected", () => console.warn("Database disconnected"));
  mongoose.connection.on("reconnected", () => console.log("Database reconnected"));
  mongoose.connection.on("error", (err) => console.error("Database error:", err.message));
};

export default dbConnect;

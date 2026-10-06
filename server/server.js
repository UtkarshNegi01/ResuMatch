// Must be the first import: other modules read process.env while they load.
import 'dotenv/config'
import express from 'express'
import cookieParser from 'cookie-parser'
import dbConnect from './config/db.js'
import authRouter from './routes/auth.routes.js'
import cors from 'cors'
import userRouter from './routes/user.routes.js'
import analysisRoutes from './routes/analysis.routes.js';
import resumeRoutes from './routes/resume.route.js'
import errorHandler from './middleware/ErrorHandler.js'

const app = express()

app.disable("x-powered-by")

// Behind a hosting proxy (Render, Railway, Vercel...) set TRUST_PROXY=1 so secure cookies
// and the login rate limit see the real client address instead of the proxy's.
if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY) || 1)

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set. Add it to server/.env before starting the server.")
  process.exit(1)
}

// builtin middlewres
app.use(express.json({ limit: "10mb" }))
app.use(cors({
    origin:process.env.CLIENT_BASE_URL || 'http://localhost:5173', // never fall back to "any origin"
    methods :['GET','POST','DELETE','PUT'],
    allowedHeaders :[
        'Content-Type',
        'X-Requested-With',
        'Cache-Control',
        'Expires',
        'Pragma'
    ],
    credentials:true
}))
app.use(cookieParser())

// CSRF guard. The login cookie is sent automatically by the browser, so another website
// could try to make it fire requests for the user. A custom header cannot be added by a
// plain cross-site form or image, and CORS only lets our own front end send one, so
// requiring it on every request that changes data shuts that door.
app.use((req, res, next) => {
  const safe = req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS'
  if (safe || req.get('X-Requested-With') === 'XMLHttpRequest') return next()
  res.status(403).json({ message: 'Blocked: missing X-Requested-With header' })
})

// user define  middlewares
// for login and register pages
app.use('/api/auth',authRouter);

// for user details
app.use('/api/user',userRouter)

// api for analyse
app.use("/api/process", analysisRoutes);

// for resume handling
app.use("/api/resume", resumeRoutes);

// Must come after every route: turns upload and parsing errors into JSON answers.
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Only take requests once the database is reachable; otherwise stop with a clear message.
try {
  await dbConnect();
} catch (err) {
  console.error("Could not connect to the database:", err.message);
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
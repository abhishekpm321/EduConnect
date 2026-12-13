
const express = require("express");
const http = require("http");
const cors = require("cors");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const User = require("./models/User");

// Routes
const authRoutes = require("./routes/authRoutes");
const approvalRoutes = require("./routes/approvalRoutes");
const adminRoutes = require("./routes/adminRoutes");
const subjectRoutes = require("./routes/subjectRoutes");
const enrollmentRoutes = require("./routes/enrollmentRoutes");
const adminProfileRoutes = require("./routes/adminProfileRoutes");
const teacherRoutes = require("./routes/teacherRoutes");
const studentRoutes = require("./routes/studentRoutes");
const meetingRoutes = require("./routes/meetingRoutes");
const studyMaterialRoutes = require("./routes/studyMaterialRoutes");
const examRoutes = require("./routes/examRoutes");

dotenv.config();

const app = express();
const httpServer = http.createServer(app);

const PORT = process.env.PORT || 5000;

// Allow multiple frontend URLs for production and local development
const CLIENT_URLS = (
  process.env.CLIENT_URL || "http://localhost:3000"
)
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(
  cors({
    origin: CLIENT_URLS,
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ==========================================
// API ROUTES - VERSION 1
// ==========================================

app.get("/", (req, res) => {
  res.send("Welcome to EduConnect API!");
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/admin", approvalRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/admin/subjects", subjectRoutes);
app.use("/api/v1/admin/enrollments", enrollmentRoutes);
app.use("/api/v1/admin/profile", adminProfileRoutes);
app.use("/api/v1/teacher", teacherRoutes);
app.use("/api/v1/student", studentRoutes);

// Study Materials routes
app.use("/api/v1/study-materials", studyMaterialRoutes);

// Exam Management routes
app.use("/api/v1/exams", examRoutes);

// Meeting routes
console.log("MOUNTING MEETING ROUTES");

app.use("/api/v1/meetings", meetingRoutes);

app.get("/api/v1/meetings/route-check", (req, res) => {
  res.status(200).json({
    message: "Meeting routes are loaded.",
  });
});

// ==========================================
// SOCKET.IO SETUP
// ==========================================

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_URLS,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

app.set("io", io);

// Role-specific cookie names
const socketCookieNames = {
  superadmin: "adminToken",
  teacher: "teacherToken",
  student: "studentToken",
};

// ==========================================
// SOCKET.IO AUTHENTICATION
// ==========================================

io.use(async (socket, next) => {
  const role = socket.handshake.auth?.role;

  try {
    const cookieName = socketCookieNames[role];

    if (!cookieName) {
      return next(new Error("Invalid authentication role."));
    }

    const cookieHeader =
      socket.handshake.headers.cookie || "";

    // Read the correct role-specific cookie
    const cookieValue = cookieHeader
      .split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith(`${cookieName}=`));

    const token = cookieValue
      ? decodeURIComponent(
          cookieValue.substring(cookieName.length + 1)
        )
      : null;

    if (!token) {
      console.error(
        `Socket: ${role} authentication cookie missing.`
      );

      return next(
        new Error("Authentication cookie missing.")
      );
    }

    let decoded;

    try {
      decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
      );
    } catch (error) {
      console.error(
        "Socket JWT verification failed:",
        error.name
      );

      return next(
        new Error("JWT verification failed.")
      );
    }

    if (decoded.role !== role) {
      console.error(
        "Socket authentication role mismatch."
      );

      return next(
        new Error("Authentication role mismatch.")
      );
    }

    let user;

    try {
      user = await User.findById(decoded.id).select(
        "-password"
      );
    } catch (error) {
      console.error(
        "Socket database lookup failed:",
        error.message
      );

      return next(
        new Error("Database lookup failed.")
      );
    }

    if (!user || user.role !== role) {
      return next(
        new Error("User not found or role mismatch.")
      );
    }

    if (user.status !== "active") {
      return next(
        new Error("Account is inactive.")
      );
    }

    if (
      role === "student" &&
      user.approvalStatus !== "approved"
    ) {
      return next(
        new Error("Student account is not approved.")
      );
    }

    socket.data.user = user;

    console.log(
      `Socket authentication successful: ${role}`
    );

    next();
  } catch (error) {
    console.error(
      "Socket authentication error:",
      error.message
    );

    next(
      new Error("Socket authentication failed.")
    );
  }
});

// ==========================================
// SOCKET.IO CONNECTION
// ==========================================

io.on("connection", (socket) => {
  const user = socket.data.user;
  const userId = user._id.toString();

  console.log(
    `${user.role} connected: ${userId}`
  );

  // JOIN PERSONAL USER ROOM
  socket.join(`user:${userId}`);

  socket.broadcast.emit("user:online", {
    userId,
    name: user.name,
    role: user.role,
  });

  // JOIN CONVERSATION ROOM
  socket.on("conversation:join", (conversation) => {
    try {
      const conversationId =
        typeof conversation === "string"
          ? conversation
          : conversation?._id;

      if (!conversationId) return;

      socket.join(
        `conversation:${conversationId}`
      );

      console.log(
        `${user.role} joined conversation: ${conversationId}`
      );
    } catch (error) {
      console.error(
        "Conversation join error:",
        error.message
      );
    }
  });

  // LEAVE CONVERSATION ROOM
  socket.on("conversation:leave", (conversationId) => {
    if (!conversationId) return;

    socket.leave(
      `conversation:${conversationId}`
    );

    console.log(
      `${user.role} left conversation: ${conversationId}`
    );
  });

  // TYPING EVENTS
  socket.on("typing:start", (conversationId) => {
    if (!conversationId) return;

    const room = `conversation:${conversationId}`;

    if (socket.rooms.has(room)) {
      socket.to(room).emit("typing:update", {
        conversationId: String(conversationId),
        userId,
        name: user.name,
        isTyping: true,
      });
    }
  });

  socket.on("typing:stop", (conversationId) => {
    if (!conversationId) return;

    const room = `conversation:${conversationId}`;

    if (socket.rooms.has(room)) {
      socket.to(room).emit("typing:update", {
        conversationId: String(conversationId),
        userId,
        name: user.name,
        isTyping: false,
      });
    }
  });

  // DISCONNECT
  socket.on("disconnect", () => {
    console.log(
      `${user.role} disconnected: ${userId}`
    );

    const remainingSockets =
      io.sockets.adapter.rooms.get(
        `user:${userId}`
      );

    if (
      !remainingSockets ||
      remainingSockets.size === 0
    ) {
      socket.broadcast.emit("user:offline", {
        userId,
      });
    }
  });
});

// ==========================================
// DATABASE CONNECTION AND SERVER STARTUP
// ==========================================

connectDB()
  .then(() => {
    httpServer.listen(PORT, () => {
      console.log(
        `Server running on port ${PORT}`
      );

      console.log(
        `Allowed Client URLs: ${CLIENT_URLS.join(", ")}`
      );
    });
  })
  .catch((error) => {
    console.error(
      "Database connection failed:",
      error.message
    );

    process.exit(1);
  });

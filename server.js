const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// CORS Configuration
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Health check
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "PT Putra Taro Paloma API is running",
    environment: process.env.NODE_ENV || "production",
    endpoints: {
      auth: "/api/auth",
      surat: "/api/surat",
      magang: "/api/magang",
      karyawan: "/api/karyawan",
      slider: "/api/slider",
      news: "/api/news",
    },
  });
});

// Routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/surat", require("./routes/suratRoutes"));
app.use("/api/surat-masuk", require("./routes/suratMasukRoutes"));
app.use("/api/magang", require("./routes/magangRoutes"));
app.use("/api/karyawan", require("./routes/karyawanRoutes"));
app.use("/api/slider", require("./routes/sliderRoutes"));
app.use("/api/news", require("./routes/newsRoutes"));

// Error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err);

  // Multer error handling
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      message: "File too large. Maximum size is 5MB for images.",
    });
  }

  res.status(500).json({
    success: false,
    message: "Internal server error",
    error: process.env.NODE_ENV === "development" ? err.message : undefined,
  });
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || "production"}`);
  console.log(`📡 API Base URL: http://localhost:${PORT}`);
});

module.exports = app;

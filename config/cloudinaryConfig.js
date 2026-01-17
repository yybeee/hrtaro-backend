const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const multer = require("multer");

// ✅ Konfigurasi Cloudinary dengan env variables
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// ✅ Test connection
cloudinary.api
  .ping()
  .then(() => console.log("✅ Cloudinary connected successfully!"))
  .catch((err) => console.error("❌ Cloudinary connection failed:", err.message));

// ✅ Storage untuk SLIDER (Public Images)
const sliderStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "hr-taro/sliders",
    allowed_formats: ["jpg", "jpeg", "png", "gif", "webp"],
    transformation: [{ width: 1200, height: 500, crop: "limit" }],
  },
});

// ✅ Storage untuk NEWS (Public Images) - NEW!
const newsStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "hr-taro/news",
    allowed_formats: ["jpg", "jpeg", "png", "gif", "webp"],
    transformation: [
      { width: 1200, height: 630, crop: "limit" }, // Optimal untuk social sharing
      { quality: "auto:good" },
      { fetch_format: "auto" },
    ],
  },
});

// ✅ Storage untuk SURAT PDF (Private Documents)
const suratStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "hr-taro/surat",
    resource_type: "raw", // untuk PDF
    allowed_formats: ["pdf"],
  },
});

// ✅ Multer Middleware untuk SLIDER
const uploadSlider = multer({
  storage: sliderStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

// ✅ Multer Middleware untuk NEWS - NEW!
const uploadNews = multer({
  storage: newsStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    // Hanya terima gambar
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed!"), false);
    }
  },
});

// ✅ Multer Middleware untuk SURAT
const uploadSurat = multer({
  storage: suratStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
});

// ✅ Storage untuk SURAT MASUK
const suratMasukStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "hr-taro/surat/masuk", // Folder terpisah untuk surat masuk
    resource_type: "raw",
    allowed_formats: ["pdf"],
  },
});

// ✅ Multer Middleware untuk SURAT MASUK
const uploadSuratMasuk = multer({
  storage: suratMasukStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed!"), false);
    }
  },
});

module.exports = {
  cloudinary,
  uploadSlider,
  uploadNews,
  uploadSurat,
  uploadSuratMasuk,
};

const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Buat folder uploads jika belum ada
const uploadDir = "./uploads/surat";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Konfigurasi storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Format: surat_001-PTP-HR-INT-XII-2025_1638264823847.pdf
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    const suratId = req.body.surat_id || timestamp;
    cb(null, `surat_${suratId}_${timestamp}${ext}`);
  },
});

// Filter hanya PDF
const fileFilter = (req, file, cb) => {
  if (file.mimetype === "application/pdf") {
    cb(null, true);
  } else {
    cb(new Error("Hanya file PDF yang diperbolehkan!"), false);
  }
};

// Konfigurasi upload
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // Max 5MB
  },
});

module.exports = upload;

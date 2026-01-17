const express = require("express");
const router = express.Router();
const path = require("path");
const { uploadSurat } = require("../config/cloudinaryConfig");
const suratController = require("../controllers/suratController");
const { authenticateToken } = require("../middleware/auth");
const { generatePDFFromDocx } = require("../utils/docxToPdf");
const formatSettingsController = require("../controllers/formatSettingsController");

// ✅ Middleware untuk cek admin HR
const isAdminHR = (req, res, next) => {
  if (req.user.username !== "admin_hr") {
    return res.status(403).json({
      success: false,
      message: "Akses ditolak. Hanya Admin HR yang dapat mengakses fitur ini.",
    });
  }
  next();
};

// ✅ ROUTES dengan authenticateToken
router.post("/generate", authenticateToken, suratController.generateSurat);
router.get("/history", authenticateToken, suratController.getHistory);
router.delete("/:id", authenticateToken, suratController.deleteSurat);
router.post("/reset-counter", authenticateToken, suratController.resetCounter);
router.get("/counter-info", authenticateToken, suratController.getCounterInfo);
router.post("/generate-sket-kerja", authenticateToken, isAdminHR, suratController.generateSketKerja);

// ✅ PDF Routes - PAKAI CLOUDINARY dengan :id di URL
router.post(
  "/:id/upload-pdf", // ✅ Pakai :id di URL (RESTful)
  authenticateToken,
  uploadSurat.single("pdf"),
  suratController.uploadPDF
);
router.get("/:id/pdf", authenticateToken, suratController.getPDF);
router.delete("/:id/pdf", authenticateToken, suratController.deletePDF);

// ✅ Arsip Route
router.get("/arsip", authenticateToken, suratController.getArsip);

// generate PDF dari DOCX Template
router.post("/generate-pdf-from-template", authenticateToken, async (req, res) => {
  try {
    console.log("📝 Generate PDF Request:", req.body);

    // Path ke template DOCX
    const templatePath = path.join(__dirname, "../templates/surat-keterangan-kerja.docx");

    // Prepare data untuk template
    const data = {
      nomor_surat: req.body.nomor_surat || "001/PTP/SKK/I/2026",
      tanggal: new Date().toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }),
      kota: "Jakarta",

      // Data pembuat surat
      pembuat_nama: req.body.pembuat_nama || req.body.pembuat_surat || "HR Manager",
      pembuat_jabatan: req.body.pembuat_jabatan || "Manager HR & GA",

      // Data karyawan
      nama_karyawan: req.body.nama_karyawan || "N/A",
      nik: req.body.nik || "N/A",
      jabatan: req.body.jabatan || "N/A",
      departemen: req.body.departemen || "N/A",

      // Isi surat
      isi_surat: req.body.isi_surat || "Adalah benar karyawan kami yang masih aktif bekerja.",
    };

    console.log("🔍 Data to fill:", data);

    // Generate PDF
    const pdfBuffer = await generatePDFFromDocx(templatePath, data);

    // Send PDF as download
    const fileName = `Surat-${data.nomor_surat.replace(/\//g, "-")}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Length", pdfBuffer.length);

    res.send(pdfBuffer);

    console.log("✅ PDF sent successfully:", fileName);
  } catch (error) {
    console.error("❌ Error in /generate-pdf-from-template:", error);
    res.status(500).json({
      success: false,
      error: "Gagal generate PDF",
      message: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
});

router.get("/format-settings", authenticateToken, isAdminHR, formatSettingsController.getFormatSettings);
router.put("/format-settings/:type", authenticateToken, isAdminHR, formatSettingsController.updateFormatSettings);
router.post("/format-settings/:type/reset", authenticateToken, isAdminHR, formatSettingsController.resetToDefault);

module.exports = router;

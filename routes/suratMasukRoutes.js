const express = require("express");
const router = express.Router();
const { uploadSuratMasuk } = require("../config/cloudinaryConfig");
const suratMasukController = require("../controllers/suratMasukController");
const { authenticateToken, isHR } = require("../middleware/auth");

// ✅ Semua route harus login
router.use(authenticateToken);

// ✅ CREATE - Tambah surat masuk dengan upload PDF
router.post("/", uploadSuratMasuk.single("pdf"), suratMasukController.createSuratMasuk);

// ✅ READ - Get arsip surat masuk (filter by year)
router.get("/arsip", suratMasukController.getArsipSuratMasuk);

// ✅ READ - Get detail surat masuk by ID
router.get("/:id", suratMasukController.getSuratMasukById);

// ✅ UPDATE - Update surat masuk
router.put("/:id", uploadSuratMasuk.single("pdf"), suratMasukController.updateSuratMasuk);

// ✅ DELETE - Hapus surat masuk
router.delete("/:id", suratMasukController.deleteSuratMasuk);

// ✅ VIEW - Get PDF for preview
router.get("/:id/pdf", suratMasukController.getPDF);

module.exports = router;

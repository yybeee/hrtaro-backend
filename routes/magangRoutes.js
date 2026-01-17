const express = require("express");
const router = express.Router();
const magangController = require("../controllers/magangController");
const { authenticateToken } = require("../middleware/auth");

console.log("✅ Magang Routes loaded");

// ============================================
// PESERTA MAGANG ROUTES
// ============================================

// Get all peserta
router.get("/peserta", authenticateToken, magangController.getPesertaMagang);

// Import HARUS SEBELUM :id route
router.post("/peserta/import", authenticateToken, magangController.importPesertaMagang);

// Get single peserta
router.get("/peserta/:id", authenticateToken, magangController.getPesertaMagangById);

// Create peserta
router.post("/peserta", authenticateToken, magangController.createPesertaMagang);

// Update peserta
router.put("/peserta/:id", authenticateToken, magangController.updatePesertaMagang);

// Delete peserta
router.delete("/peserta/:id", authenticateToken, magangController.deletePesertaMagang);

// ============================================
// SURAT PENERIMAAN ROUTES
// ============================================

router.get("/surat-penerimaan", authenticateToken, magangController.getSuratPenerimaan);
router.post("/surat-penerimaan", authenticateToken, magangController.createSuratPenerimaan);
router.get("/surat-penerimaan/:peserta_id", authenticateToken, magangController.getSuratPenerimaanByPeserta);

// ✅ UPDATED: Support both GET and POST for PDF generation
router.get("/peserta/:peserta_id/surat-penerimaan/pdf", authenticateToken, magangController.generatePDFSuratPenerimaan);
router.post("/peserta/:peserta_id/surat-penerimaan/pdf", authenticateToken, magangController.generatePDFSuratPenerimaan);

// ============================================
// SURAT PENYELESAIAN ROUTES
// ============================================

router.get("/surat-penyelesaian", authenticateToken, magangController.getSuratPenyelesaian);
router.post("/surat-penyelesaian", authenticateToken, magangController.createSuratPenyelesaian);
router.get("/surat-penyelesaian/:peserta_id", authenticateToken, magangController.getSuratPenyelesaianByPeserta);

// ✅ UPDATED: Support both GET and POST for PDF generation
router.get("/peserta/:peserta_id/surat-penyelesaian/pdf", authenticateToken, magangController.generatePDFSuratPenyelesaian);
router.post("/peserta/:peserta_id/surat-penyelesaian/pdf", authenticateToken, magangController.generatePDFSuratPenyelesaian);

console.log("✅ All magang routes registered");

module.exports = router;

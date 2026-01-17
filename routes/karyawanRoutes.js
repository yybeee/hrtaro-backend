const express = require("express");
const router = express.Router();
const karyawanController = require("../controllers/karyawanController");
const { authenticateToken } = require("../middleware/auth");

console.log("✅ Karyawan Routes loaded");

// Karyawan CRUD
router.get("/", authenticateToken, karyawanController.getAllKaryawan);
router.get("/:id", authenticateToken, karyawanController.getKaryawanById);
router.post("/", authenticateToken, karyawanController.createKaryawan);
router.put("/:id", authenticateToken, karyawanController.updateKaryawan);
router.delete("/:id", authenticateToken, karyawanController.deleteKaryawan);

// Import Excel
router.post("/import", authenticateToken, karyawanController.importExcel);
router.get("/template/download", karyawanController.downloadTemplate);

module.exports = router;

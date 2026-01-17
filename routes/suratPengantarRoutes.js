const express = require("express");
const router = express.Router();
const suratPengantarController = require("../controllers/suratPengantarController");
const { authenticateToken } = require("../middleware/auth");

router.get("/", authenticateToken, suratPengantarController.getAllSuratPengantar);
router.post("/", authenticateToken, suratPengantarController.createSuratPengantar);
router.post("/:id/approve", authenticateToken, suratPengantarController.approveSuratPengantar);
router.post("/:id/reject", authenticateToken, suratPengantarController.rejectSuratPengantar);
router.delete("/:id", authenticateToken, suratPengantarController.deleteSuratPengantar);

module.exports = router;

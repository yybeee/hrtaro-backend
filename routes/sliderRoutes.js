const express = require("express");
const router = express.Router();
const { uploadSlider } = require("../config/cloudinaryConfig"); // ← UPDATE: Import dari cloudinaryConfig
const sliderController = require("../controllers/sliderController");
const { authenticateToken, isHR } = require("../middleware/auth");

// ✅ GET ALL SLIDERS (Public - untuk display di dashboard)
router.get("/", sliderController.getAllSliders);

// ✅ UPLOAD IMAGE (Protected - HR Only)
router.post("/upload", authenticateToken, isHR, uploadSlider.single("image"), sliderController.uploadImage);

// ✅ CREATE SLIDER (Protected - HR Only)
router.post("/", authenticateToken, isHR, sliderController.createSlider);

// ✅ UPDATE SLIDER (Protected - HR Only)
router.put("/:id", authenticateToken, isHR, sliderController.updateSlider);

// ✅ DELETE SLIDER (Protected - HR Only)
router.delete("/:id", authenticateToken, isHR, sliderController.deleteSlider);

// ✅ REORDER SLIDERS (Protected - HR Only)
router.post("/reorder", authenticateToken, isHR, sliderController.reorderSliders);

module.exports = router;

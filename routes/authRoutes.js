const express = require("express");
const router = express.Router();
const { authenticateToken, isHR } = require("../middleware/auth");
const authController = require("../controllers/authController");

// Public routes
router.post("/login", authController.login);
router.post("/logout", authController.logout);

// Protected routes - Any authenticated user
router.get("/me", authenticateToken, authController.getMe);
router.post("/change-password", authenticateToken, authController.changePassword);

// Protected routes - HR Only
router.post("/register", authenticateToken, isHR, authController.registerUser);
router.get("/users", authenticateToken, isHR, authController.getAllUsers);
router.put("/users/:id", authenticateToken, isHR, authController.updateUser);

module.exports = router;

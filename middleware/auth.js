const jwt = require("jsonwebtoken");
const db = require("../config/database");

// Middleware untuk cek token
exports.authenticateToken = async (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Token tidak ditemukan",
    });
  }

  try {
    const user = jwt.verify(token, process.env.JWT_SECRET || "your-secret-key-2024");

    // Verifikasi user masih ada di database
    const [users] = await db.query("SELECT id, username, division, role FROM users WHERE id = ?", [user.id]);

    if (!users || users.length === 0) {
      return res.status(403).json({
        success: false,
        message: "User tidak ditemukan",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("❌ Auth error:", error.message);

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expired. Silakan login kembali.",
      });
    }

    return res.status(403).json({
      success: false,
      message: "Token tidak valid",
    });
  }
};

// Middleware untuk cek HR
exports.isHR = (req, res, next) => {
  const { division, username } = req.user;

  if (division === "HR" || division === "HR&GA" || username === "admin_hr") {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: "Hanya HR yang dapat mengakses fitur ini",
  });
};

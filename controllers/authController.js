const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../config/database");

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-2024";

// Login
exports.login = async (req, res) => {
  try {
    console.log("=== 🔐 LOGIN REQUEST ===");
    console.log("📧 Username:", req.body.username);

    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username dan password harus diisi",
      });
    }

    const [users] = await db.query("SELECT * FROM users WHERE username = ?", [username]);

    if (!users || users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Username atau password salah",
      });
    }

    const user = users[0];

    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: "Username atau password salah",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        division: user.division,
        divisi: user.division,
        role: user.role,
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    console.log("✅ Login berhasil:", user.username);

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        division: user.division,
        divisi: user.division,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("🔥 ERROR LOGIN:", error);
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};

// Logout
exports.logout = async (req, res) => {
  try {
    res.json({
      success: true,
      message: "Logout berhasil",
    });
  } catch (error) {
    console.error("Error logout:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Get All Users
exports.getAllUsers = async (req, res) => {
  try {
    const [users] = await db.query("SELECT id, username, division, role, created_at FROM users ORDER BY created_at DESC");

    res.json({
      success: true,
      users,
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching users: " + error.message,
    });
  }
};

// Register User
exports.registerUser = async (req, res) => {
  try {
    const { username, password, division, role } = req.body;

    console.log("📝 Register request:", { username, division, role });

    if (!username || !password || !division) {
      return res.status(400).json({
        success: false,
        message: "Username, password, dan division harus diisi",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password minimal 6 karakter",
      });
    }

    const [existing] = await db.query("SELECT id FROM users WHERE username = ?", [username]);
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Username sudah digunakan",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await db.query("INSERT INTO users (username, password, division, role) VALUES (?, ?, ?, ?)", [username, hashedPassword, division, role || "user"]);

    console.log("✅ User berhasil dibuat:", username);

    res.json({
      success: true,
      message: "User berhasil ditambahkan",
    });
  } catch (error) {
    console.error("Error creating user:", error);
    res.status(500).json({
      success: false,
      message: "Error creating user: " + error.message,
    });
  }
};

// Update User
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { username, password, division, role } = req.body;

    const [existing] = await db.query("SELECT id FROM users WHERE id = ?", [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan",
      });
    }

    // Jika ada password baru, hash dulu
    if (password && password.trim() !== "") {
      const hashedPassword = await bcrypt.hash(password, 10);
      await db.query("UPDATE users SET username = ?, password = ?, division = ?, role = ? WHERE id = ?", [username, hashedPassword, division, role, id]);
    } else {
      // Update tanpa password
      await db.query("UPDATE users SET username = ?, division = ?, role = ? WHERE id = ?", [username, division, role, id]);
    }

    console.log("✅ User berhasil diupdate:", username);

    res.json({
      success: true,
      message: "User berhasil diupdate",
    });
  } catch (error) {
    console.error("Error updating user:", error);
    res.status(500).json({
      success: false,
      message: "Error updating user: " + error.message,
    });
  }
};

// Change Password
exports.changePassword = async (req, res) => {
  try {
    const userId = req.user.id; // Dari JWT token
    const { oldPassword, newPassword } = req.body;

    console.log("🔐 Change Password Request - User ID:", userId);

    // Validasi input
    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Password lama dan password baru harus diisi",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password baru minimal 6 karakter",
      });
    }

    // Cek user exists
    const [users] = await db.query("SELECT * FROM users WHERE id = ?", [userId]);

    if (!users || users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan",
      });
    }

    const user = users[0];

    // ✅ Verifikasi password lama
    const isValidOldPassword = await bcrypt.compare(oldPassword, user.password);

    if (!isValidOldPassword) {
      return res.status(401).json({
        success: false,
        message: "Password lama tidak sesuai",
      });
    }

    // ✅ Cek apakah password baru sama dengan password lama
    const isSamePassword = await bcrypt.compare(newPassword, user.password);
    if (isSamePassword) {
      return res.status(400).json({
        success: false,
        message: "Password baru tidak boleh sama dengan password lama",
      });
    }

    // Hash password baru
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await db.query("UPDATE users SET password = ? WHERE id = ?", [hashedPassword, userId]);

    console.log("✅ Password berhasil diubah - User:", user.username);

    res.json({
      success: true,
      message: "Password berhasil diubah",
    });
  } catch (error) {
    console.error("🔥 Error changing password:", error);
    res.status(500).json({
      success: false,
      message: "Error changing password: " + error.message,
    });
  }
};

// Get current user info
exports.getMe = async (req, res) => {
  try {
    const userId = req.user.id;

    const [users] = await db.query("SELECT id, username, division, role, created_at FROM users WHERE id = ?", [userId]);

    if (!users || users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan",
      });
    }

    res.json({
      success: true,
      user: {
        ...users[0],
        divisi: users[0].division,
      },
    });
  } catch (error) {
    console.error("Error getting user:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

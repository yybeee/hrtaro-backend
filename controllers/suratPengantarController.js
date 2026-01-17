const db = require("../config/database");

// Get All Surat Pengantar
exports.getAllSuratPengantar = async (req, res) => {
  try {
    const [suratList] = await db.query(
      `SELECT sp.*,
              u1.username as approved_by_1_name, u1.division as approved_by_1_dept,
              u2.username as approved_by_2_name, u2.division as approved_by_2_dept
       FROM surat_pengantar sp
       LEFT JOIN users u1 ON sp.approved_by_1 = u1.id
       LEFT JOIN users u2 ON sp.approved_by_2 = u2.id
       ORDER BY sp.created_at DESC`
    );

    res.json({ success: true, data: suratList });
  } catch (error) {
    console.error("❌ Error fetching surat pengantar:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching surat pengantar: " + error.message,
    });
  }
};

// Create Surat Pengantar (Security Only)
exports.createSuratPengantar = async (req, res) => {
  try {
    const { nama, keterangan } = req.body;
    const { id: userId, username, division } = req.user;

    // Validasi: Hanya Security yang bisa buat
    if (division !== "Security") {
      return res.status(403).json({
        success: false,
        message: "Hanya departemen Security yang dapat membuat surat pengantar",
      });
    }

    if (!nama || !nama.trim() || !keterangan || !keterangan.trim()) {
      return res.status(400).json({
        success: false,
        message: "Nama dan keterangan harus diisi",
      });
    }

    const [result] = await db.query(
      `INSERT INTO surat_pengantar 
       (nama, keterangan, created_by, created_by_username, created_by_department, status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [nama.trim(), keterangan.trim(), userId, username, division]
    );

    res.json({
      success: true,
      message: "Surat pengantar berhasil dibuat",
      id: result.insertId,
    });
  } catch (error) {
    console.error("❌ Error creating surat pengantar:", error);
    res.status(500).json({
      success: false,
      message: "Error creating surat pengantar: " + error.message,
    });
  }
};

// Approve Surat Pengantar
exports.approveSuratPengantar = async (req, res) => {
  try {
    const { id } = req.params;
    const { id: userId, username, division } = req.user;

    const [surat] = await db.query(`SELECT * FROM surat_pengantar WHERE id = ?`, [id]);

    if (!surat || surat.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Surat pengantar tidak ditemukan",
      });
    }

    const suratData = surat[0];

    // Validasi
    if (suratData.created_by === userId) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak dapat menyetujui surat yang Anda buat sendiri",
      });
    }

    if (division === "Security") {
      return res.status(403).json({
        success: false,
        message: "Departemen Security tidak dapat menyetujui surat pengantar",
      });
    }

    if (suratData.approved_by_1 === userId || suratData.approved_by_2 === userId) {
      return res.status(400).json({
        success: false,
        message: "Anda sudah menyetujui surat ini",
      });
    }

    let newStatus = "pending";

    if (!suratData.approved_by_1) {
      await db.query(
        `UPDATE surat_pengantar 
         SET approved_by_1 = ?, approved_by_1_username = ?, approved_by_1_department = ?, approved_at_1 = NOW()
         WHERE id = ?`,
        [userId, username, division, id]
      );
    } else if (!suratData.approved_by_2) {
      await db.query(
        `UPDATE surat_pengantar 
         SET approved_by_2 = ?, approved_by_2_username = ?, approved_by_2_department = ?, approved_at_2 = NOW(), status = 'approved'
         WHERE id = ?`,
        [userId, username, division, id]
      );
      newStatus = "approved";
    } else {
      return res.status(400).json({
        success: false,
        message: "Surat sudah disetujui oleh 2 departemen",
      });
    }

    res.json({
      success: true,
      message: newStatus === "approved" ? "Surat pengantar berhasil disetujui sepenuhnya!" : "Approval pertama berhasil, menunggu approval ke-2",
      status: newStatus,
    });
  } catch (error) {
    console.error("❌ Error approving surat:", error);
    res.status(500).json({
      success: false,
      message: "Error approving surat: " + error.message,
    });
  }
};

// Reject Surat Pengantar
exports.rejectSuratPengantar = async (req, res) => {
  try {
    const { id } = req.params;
    const { id: userId, division } = req.user;

    if (division === "Security") {
      return res.status(403).json({
        success: false,
        message: "Departemen Security tidak dapat menolak surat pengantar",
      });
    }

    const [surat] = await db.query(`SELECT * FROM surat_pengantar WHERE id = ?`, [id]);

    if (!surat || surat.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Surat pengantar tidak ditemukan",
      });
    }

    if (surat[0].created_by === userId) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak dapat menolak surat yang Anda buat sendiri",
      });
    }

    await db.query(`UPDATE surat_pengantar SET status = 'rejected' WHERE id = ?`, [id]);

    res.json({
      success: true,
      message: "Surat pengantar ditolak",
    });
  } catch (error) {
    console.error("❌ Error rejecting surat:", error);
    res.status(500).json({
      success: false,
      message: "Error rejecting surat: " + error.message,
    });
  }
};

// Delete Surat Pengantar
exports.deleteSuratPengantar = async (req, res) => {
  try {
    const { id } = req.params;
    const { id: userId } = req.user;

    const [surat] = await db.query(`SELECT * FROM surat_pengantar WHERE id = ?`, [id]);

    if (!surat || surat.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Surat pengantar tidak ditemukan",
      });
    }

    if (surat[0].created_by !== userId) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak dapat menghapus surat yang dibuat orang lain",
      });
    }

    await db.query(`DELETE FROM surat_pengantar WHERE id = ?`, [id]);

    res.json({
      success: true,
      message: "Surat pengantar berhasil dihapus",
    });
  } catch (error) {
    console.error("❌ Error deleting surat:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting surat: " + error.message,
    });
  }
};

const db = require("../config/database");
const { cloudinary } = require("../config/cloudinaryConfig");

// ✅ CREATE - Tambah Surat Masuk
exports.createSuratMasuk = async (req, res) => {
  try {
    console.log("📝 Create Surat Masuk Request:", req.body);
    console.log("📁 File:", req.file);

    const { noSurat, dari, keterangan, tanggal } = req.body;
    const { id: userId } = req.user;

    // Validasi input
    if (!noSurat || noSurat.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Nomor surat harus diisi",
      });
    }

    if (!dari || dari.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Pengirim surat harus diisi",
      });
    }

    if (!keterangan || keterangan.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Keterangan surat harus diisi",
      });
    }

    // Cek duplikasi nomor surat
    const [existingSurat] = await db.query("SELECT id FROM surat_masuk WHERE no_surat = ?", [noSurat]);

    if (existingSurat.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Nomor surat sudah digunakan",
      });
    }

    // Tentukan tanggal
    const suratTanggal = tanggal || new Date().toISOString().split("T")[0];
    const suratYear = new Date(suratTanggal).getFullYear();

    // Data untuk insert
    let pdfUrl = null;
    let pdfPublicId = null;
    let pdfFileName = null;

    // Jika ada file PDF yang diupload
    if (req.file) {
      pdfUrl = req.file.path; // Full Cloudinary URL
      pdfPublicId = req.file.filename; // Cloudinary public_id
      pdfFileName = req.file.originalname;

      console.log("✅ PDF uploaded to Cloudinary:");
      console.log("   URL:", pdfUrl);
      console.log("   ID:", pdfPublicId);
    }

    // Insert ke database
    const [result] = await db.query(
      `INSERT INTO surat_masuk 
       (no_surat, dari, keterangan, pdf_url, pdf_public_id, pdf_file_name, tanggal, year, created_by) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [noSurat, dari, keterangan, pdfUrl, pdfPublicId, pdfFileName, suratTanggal, suratYear, userId]
    );

    // Get data yang baru diinsert
    const [newSurat] = await db.query("SELECT * FROM surat_masuk WHERE id = ?", [result.insertId]);

    console.log(`✅ Surat masuk created successfully: ${noSurat}`);

    res.status(201).json({
      success: true,
      message: "Surat masuk berhasil ditambahkan",
      data: newSurat[0],
    });
  } catch (error) {
    console.error("❌ Error creating surat masuk:", error);
    res.status(500).json({
      success: false,
      message: "Gagal menambahkan surat masuk",
      error: error.message,
    });
  }
};

// ✅ READ - Get Arsip Surat Masuk
exports.getArsipSuratMasuk = async (req, res) => {
  try {
    const { year, page = 1, limit = 100 } = req.query;

    console.log("📖 Get Arsip Surat Masuk:", { year, page, limit });

    if (!year) {
      return res.status(400).json({
        success: false,
        message: "Tahun harus diisi",
      });
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Query dengan filter tahun
    let query = `SELECT s.*, u.username 
                 FROM surat_masuk s
                 LEFT JOIN users u ON s.created_by = u.id
                 WHERE s.year = ?`;

    let countQuery = `SELECT COUNT(*) as count FROM surat_masuk WHERE year = ?`;

    const params = [parseInt(year)];

    query += ` ORDER BY s.tanggal DESC, s.created_at DESC LIMIT ? OFFSET ?`;

    const [suratMasuk] = await db.query(query, [...params, parseInt(limit), parseInt(offset)]);
    const [totalResult] = await db.query(countQuery, params);
    const total = totalResult[0].count;

    console.log(`✅ Found ${suratMasuk.length} surat masuk for year ${year}`);

    res.json({
      success: true,
      data: suratMasuk,
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / parseInt(limit)),
    });
  } catch (error) {
    console.error("❌ Error fetching arsip surat masuk:", error);
    res.status(500).json({
      success: false,
      message: "Gagal mengambil data arsip",
      error: error.message,
    });
  }
};

// ✅ READ - Get Detail Surat Masuk by ID
exports.getSuratMasukById = async (req, res) => {
  try {
    const { id } = req.params;

    const [suratMasuk] = await db.query(
      `SELECT s.*, u.username 
       FROM surat_masuk s
       LEFT JOIN users u ON s.created_by = u.id
       WHERE s.id = ?`,
      [id]
    );

    if (suratMasuk.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Surat masuk tidak ditemukan",
      });
    }

    res.json({
      success: true,
      data: suratMasuk[0],
    });
  } catch (error) {
    console.error("❌ Error fetching surat masuk:", error);
    res.status(500).json({
      success: false,
      message: "Gagal mengambil detail surat masuk",
      error: error.message,
    });
  }
};

// ✅ UPDATE - Update Surat Masuk
exports.updateSuratMasuk = async (req, res) => {
  try {
    const { id } = req.params;
    const { noSurat, dari, keterangan } = req.body;

    console.log("🔄 Update Surat Masuk:", { id, noSurat, dari, keterangan });

    // Get existing surat
    const [existingSurat] = await db.query("SELECT * FROM surat_masuk WHERE id = ?", [id]);

    if (existingSurat.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Surat masuk tidak ditemukan",
      });
    }

    const surat = existingSurat[0];

    // Cek duplikasi nomor surat jika diubah
    if (noSurat && noSurat !== surat.no_surat) {
      const [duplicate] = await db.query("SELECT id FROM surat_masuk WHERE no_surat = ? AND id != ?", [noSurat, id]);

      if (duplicate.length > 0) {
        return res.status(409).json({
          success: false,
          message: "Nomor surat sudah digunakan",
        });
      }
    }

    // Prepare update data
    const updateData = {
      no_surat: noSurat || surat.no_surat,
      dari: dari || surat.dari,
      keterangan: keterangan || surat.keterangan,
      pdf_url: surat.pdf_url,
      pdf_public_id: surat.pdf_public_id,
      pdf_file_name: surat.pdf_file_name,
    };

    // Update PDF jika ada file baru
    if (req.file) {
      // Hapus PDF lama dari Cloudinary
      if (surat.pdf_public_id) {
        try {
          await cloudinary.uploader.destroy(surat.pdf_public_id, {
            resource_type: "raw",
          });
          console.log("🗑️ Deleted old PDF from Cloudinary:", surat.pdf_public_id);
        } catch (err) {
          console.error("⚠️ Error deleting old PDF:", err.message);
        }
      }

      updateData.pdf_url = req.file.path;
      updateData.pdf_public_id = req.file.filename;
      updateData.pdf_file_name = req.file.originalname;

      console.log("✅ New PDF uploaded:", updateData.pdf_url);
    }

    // Update database
    await db.query(
      `UPDATE surat_masuk SET 
       no_surat = ?, dari = ?, keterangan = ?, 
       pdf_url = ?, pdf_public_id = ?, pdf_file_name = ?,
       updated_at = NOW()
       WHERE id = ?`,
      [updateData.no_surat, updateData.dari, updateData.keterangan, updateData.pdf_url, updateData.pdf_public_id, updateData.pdf_file_name, id]
    );

    // Get updated data
    const [updatedSurat] = await db.query("SELECT * FROM surat_masuk WHERE id = ?", [id]);

    console.log(`✅ Surat masuk updated: ${id}`);

    res.json({
      success: true,
      message: "Surat masuk berhasil diupdate",
      data: updatedSurat[0],
    });
  } catch (error) {
    console.error("❌ Error updating surat masuk:", error);
    res.status(500).json({
      success: false,
      message: "Gagal mengupdate surat masuk",
      error: error.message,
    });
  }
};

// ✅ DELETE - Hapus Surat Masuk
exports.deleteSuratMasuk = async (req, res) => {
  try {
    const { id } = req.params;

    console.log("🗑️ Delete Surat Masuk:", id);

    // Get surat data untuk hapus PDF dari Cloudinary
    const [suratMasuk] = await db.query("SELECT * FROM surat_masuk WHERE id = ?", [id]);

    if (suratMasuk.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Surat masuk tidak ditemukan",
      });
    }

    const surat = suratMasuk[0];

    // Hapus PDF dari Cloudinary jika ada
    if (surat.pdf_public_id) {
      try {
        await cloudinary.uploader.destroy(surat.pdf_public_id, {
          resource_type: "raw",
        });
        console.log("✅ PDF deleted from Cloudinary:", surat.pdf_public_id);
      } catch (cloudinaryError) {
        console.error("⚠️ Failed to delete PDF from Cloudinary:", cloudinaryError.message);
        // Lanjutkan penghapusan dari database meskipun gagal hapus dari Cloudinary
      }
    }

    // Hapus dari database
    await db.query("DELETE FROM surat_masuk WHERE id = ?", [id]);

    console.log(`✅ Surat masuk deleted: ${id}`);

    res.json({
      success: true,
      message: "Surat masuk berhasil dihapus",
    });
  } catch (error) {
    console.error("❌ Error deleting surat masuk:", error);
    res.status(500).json({
      success: false,
      message: "Gagal menghapus surat masuk",
      error: error.message,
    });
  }
};

// ✅ VIEW PDF - Get PDF untuk preview
exports.getPDF = async (req, res) => {
  try {
    const { id } = req.params;

    console.log("📥 Get PDF Request for ID:", id);

    const [surat] = await db.query("SELECT pdf_url, no_surat FROM surat_masuk WHERE id = ?", [id]);

    if (!surat || surat.length === 0) {
      console.log("❌ Surat not found");
      return res.status(404).json({
        success: false,
        message: "Surat tidak ditemukan",
      });
    }

    const suratData = surat[0];

    if (!suratData.pdf_url) {
      console.log("❌ PDF not uploaded yet");
      return res.status(404).json({
        success: false,
        message: "PDF belum diupload",
      });
    }

    // ✅ Fetch dari Cloudinary lewat backend (bypass CORS)
    const axios = require("axios");
    console.log("🌐 Fetching PDF from:", suratData.pdf_url);

    const response = await axios.get(suratData.pdf_url, {
      responseType: "arraybuffer",
      timeout: 30000, // 30 detik timeout
    });

    console.log("✅ PDF fetched successfully, size:", response.data.byteLength);

    // ✅ Set headers untuk PDF
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${suratData.no_surat}.pdf"`);
    res.setHeader("Content-Length", response.data.byteLength);
    res.send(Buffer.from(response.data));
  } catch (error) {
    console.error("❌ Error getting PDF:", error.message);
    res.status(500).json({
      success: false,
      message: "Error getting PDF: " + error.message,
    });
  }
};

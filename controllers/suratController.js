const db = require("../config/database");
const { cloudinary } = require("../config/cloudinaryConfig");
const formatController = require("./formatSettingsController");

exports.generateSurat = async (req, res) => {
  try {
    console.log("📝 Generate Surat Request:", req.body);

    const { type, keterangan, pembuat_surat } = req.body;
    const { division, id: userId } = req.user;

    console.log("👤 User Info from JWT:", { division, userId });

    // ✅ Validasi division dari user
    if (!division || division.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "User tidak memiliki division. Hubungi admin!",
      });
    }

    // Validasi input
    if (!pembuat_surat || pembuat_surat.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Nama pembuat surat harus diisi",
      });
    }

    if (!keterangan || keterangan.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Keterangan surat harus diisi",
      });
    }

    const currentDate = new Date();
    const month = currentDate.getMonth() + 1;
    const year = currentDate.getFullYear();

    await db.query("START TRANSACTION");

    // ✅ CEK: Ada nomor yang deleted dengan type, month, year yang sama?
    const [deletedSurat] = await db.query(
      `SELECT * FROM surat_numbers 
       WHERE type = ? AND month = ? AND year = ? AND is_deleted = 1
       ORDER BY nomor_surat ASC
       LIMIT 1 FOR UPDATE`,
      [type, month, year]
    );

    console.log(`🔍 Found ${deletedSurat.length} deleted numbers to reuse`);

    let nomorSurat;
    let divisionUsed; // ✅ DEKLARASI VARIABLE

    if (deletedSurat.length > 0) {
      // ✅ REUSE: Pakai nomor yang sudah dihapus
      const reusedSurat = deletedSurat[0];
      const nomorUrut = reusedSurat.nomor_surat.split("/")[0];

      // ✅ Generate nomor dengan format dari database
      const result = await formatController.generateNomorSurat(type, division, parseInt(nomorUrut), month, year);

      nomorSurat = result.nomorSurat;
      divisionUsed = result.divisionUsed;

      await db.query(
        `UPDATE surat_numbers 
         SET nomor_surat = ?, division = ?, keterangan = ?, pembuat_surat = ?, created_by = ?, 
             is_deleted = 0, deleted_at = NULL, deleted_by = NULL,
             created_at = NOW()
         WHERE id = ?`,
        [nomorSurat, divisionUsed, keterangan, pembuat_surat, userId, reusedSurat.id]
      );

      console.log(`✅ Reuse deleted number: ${nomorSurat} (Division: ${divisionUsed})`);
    } else {
      // ✅ GENERATE BARU - Counter GLOBAL
      await db.query(
        `INSERT INTO surat_counter (division, type, month, year, counter) 
         VALUES ('GLOBAL', ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE counter = counter + 1`,
        [type, month, year]
      );

      const [currentCounter] = await db.query(
        `SELECT counter FROM surat_counter 
         WHERE division = 'GLOBAL' AND type = ? AND month = ? AND year = ?`,
        [type, month, year]
      );

      const nomorUrut = currentCounter[0].counter;

      // ✅ Generate nomor dengan format dari database
      const result = await formatController.generateNomorSurat(type, division, nomorUrut, month, year);

      nomorSurat = result.nomorSurat;
      divisionUsed = result.divisionUsed;

      console.log(`✅ Generate new number: ${nomorSurat} (Type: ${type}, Division: ${divisionUsed})`);

      await db.query(
        `INSERT INTO surat_numbers (nomor_surat, division, type, keterangan, pembuat_surat, month, year, created_by, is_deleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [nomorSurat, divisionUsed, type, keterangan, pembuat_surat, month, year, userId]
      );
    }

    await db.query("COMMIT");

    res.json({
      success: true,
      nomorSurat,
      keterangan,
      pembuat_surat,
      division: divisionUsed,
      createdAt: currentDate,
    });

    console.log(`✅ Surat generated successfully: ${nomorSurat}`);
  } catch (error) {
    await db.query("ROLLBACK");
    console.error("❌ Error generating surat:", error);
    res.status(500).json({
      success: false,
      message: "Error generating surat number: " + error.message,
    });
  }
};

// ✅ Soft Delete
exports.deleteSurat = async (req, res) => {
  try {
    const { id } = req.params;
    const { id: userId } = req.user;

    await db.query("UPDATE surat_numbers SET is_deleted = 1, deleted_at = NOW(), deleted_by = ? WHERE id = ?", [userId, id]);

    res.json({
      success: true,
      message: "Surat berhasil dihapus dan nomornya bisa dipakai lagi",
    });
  } catch (error) {
    console.error("❌ Error deleting surat:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting surat: " + error.message,
    });
  }
};

exports.getHistory = async (req, res) => {
  try {
    console.log("📖 Get History Request:", {
      query: req.query,
      user: req.user,
    });

    const { limit = 20, page = 1, type, search } = req.query;
    const { division: userDivision } = req.user;
    const offset = (page - 1) * limit;

    // ✅ Cek apakah user adalah HR/HR&GA
    const isHR = userDivision === "HR" || userDivision === "HR&GA";

    let query = `SELECT s.*, u.username, u.division as user_division
                 FROM surat_numbers s
                 JOIN users u ON s.created_by = u.id
                 WHERE s.is_deleted = 0`;

    let countQuery = `SELECT COUNT(*) as count FROM surat_numbers s
                      JOIN users u ON s.created_by = u.id
                      WHERE s.is_deleted = 0`;

    let params = [];
    let countParams = [];

    // ✅ Filter berdasarkan division (kecuali HR bisa lihat semua)
    if (!isHR) {
      query += ` AND s.division = ?`;
      countQuery += ` AND s.division = ?`;
      params.push(userDivision);
      countParams.push(userDivision);
    }

    if (type) {
      query += ` AND s.type = ?`;
      countQuery += ` AND s.type = ?`;
      params.push(type);
      countParams.push(type);
    }

    if (search && search.trim() !== "") {
      const searchTerm = `%${search.trim()}%`;
      query += ` AND (s.nomor_surat LIKE ? OR s.keterangan LIKE ? OR s.pembuat_surat LIKE ? OR u.username LIKE ?)`;
      countQuery += ` AND (s.nomor_surat LIKE ? OR s.keterangan LIKE ? OR s.pembuat_surat LIKE ? OR u.username LIKE ?)`;

      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    query += ` ORDER BY s.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    console.log("🔍 Executing query:", query);
    console.log("📊 Params:", params);

    const [history] = await db.query(query, params);
    const [total] = await db.query(countQuery, countParams);

    console.log(`✅ Found ${history.length} records`);

    res.json({
      success: true,
      history,
      total: total[0].count,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total[0].count / limit),
      isHR,
    });
  } catch (error) {
    console.error("❌ Error fetching history:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching history: " + error.message,
    });
  }
};

// ✅ RESET COUNTER - Hanya untuk HR
exports.resetCounter = async (req, res) => {
  try {
    const { division: userDivision } = req.user;
    const { year, type, division } = req.body;

    console.log("🔄 Reset Counter Request:", { year, type, division, userDivision });

    const isHR = req.user.username === "admin_hr";
    if (!isHR) {
      return res.status(403).json({
        success: false,
        message: "Hanya HR yang dapat mereset counter surat",
      });
    }

    if (!year) {
      return res.status(400).json({
        success: false,
        message: "Tahun harus diisi",
      });
    }

    await db.query("START TRANSACTION");

    // ✅ BUILD QUERY berdasarkan filter
    // Counter selalu GLOBAL, filter by type only
    let counterDeleteQuery = "DELETE FROM surat_counter WHERE year = ? AND division = 'GLOBAL'";
    let suratUpdateQuery = "UPDATE surat_numbers SET is_deleted = 1, deleted_at = NOW(), deleted_by = ? WHERE year = ? AND is_deleted = 0";

    let counterParams = [year];
    let suratParams = [req.user.id, year];

    // Filter by type
    if (type && type !== "all") {
      counterDeleteQuery += " AND type = ?";
      suratUpdateQuery += " AND type = ?";
      counterParams.push(type);
      suratParams.push(type);
    }

    // Filter by division (hanya untuk surat_numbers, bukan counter)
    if (division && division !== "all") {
      suratUpdateQuery += " AND division = ?";
      suratParams.push(division);
    }

    // ✅ HAPUS COUNTER
    const [counterResult] = await db.query(counterDeleteQuery, counterParams);
    console.log(`✅ Counter deleted: ${counterResult.affectedRows} rows`);

    // ✅ SOFT DELETE surat
    const [suratResult] = await db.query(suratUpdateQuery, suratParams);
    console.log(`✅ Surat soft deleted: ${suratResult.affectedRows} rows`);

    await db.query("COMMIT");

    // Build response message
    let message = `Counter dan surat tahun ${year}`;
    if (division && division !== "all") {
      message += ` division ${division}`;
    }
    if (type && type !== "all") {
      message += ` tipe ${type}`;
    }
    message += ` berhasil direset. Nomor akan dimulai dari 001 lagi.`;

    res.json({
      success: true,
      message,
      countersDeleted: counterResult.affectedRows,
      suratsDeleted: suratResult.affectedRows,
    });
  } catch (error) {
    await db.query("ROLLBACK");
    console.error("❌ Error resetting counter:", error);
    res.status(500).json({
      success: false,
      message: "Error resetting counter: " + error.message,
    });
  }
};

// ✅ Upload PDF untuk surat - CLOUDINARY VERSION
exports.uploadPDF = async (req, res) => {
  try {
    console.log("📎 Upload PDF Request");
    console.log("📁 File:", req.file ? "EXISTS" : "NOT FOUND");
    console.log("📦 Params:", req.params);
    console.log("📦 Body:", req.body);

    const { id } = req.params; // ✅ Ambil id dari URL params
    const file = req.file;

    if (!file) {
      return res.status(400).json({
        success: false,
        message: "File PDF harus diupload",
      });
    }

    if (!id) {
      // ✅ GANTI surat_id jadi id
      return res.status(400).json({
        success: false,
        message: "ID surat harus diisi",
      });
    }

    // ✅ Cek apakah surat ada
    const [surat] = await db.query(
      "SELECT id, pdf_url FROM surat_numbers WHERE id = ?",
      [id] // ✅ GANTI surat_id jadi id
    );

    if (!surat || surat.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Surat tidak ditemukan",
      });
    }

    // ✅ Hapus PDF lama dari Cloudinary jika ada
    const oldPdfUrl = surat[0].pdf_url;
    if (oldPdfUrl && oldPdfUrl.includes("cloudinary.com")) {
      try {
        const urlParts = oldPdfUrl.split("/");
        const uploadIndex = urlParts.indexOf("upload");

        if (uploadIndex !== -1 && urlParts.length > uploadIndex + 1) {
          const publicIdParts = urlParts.slice(uploadIndex + 2);
          const publicIdWithExt = publicIdParts.join("/");
          const publicId = publicIdWithExt.split(".")[0];

          await cloudinary.uploader.destroy(publicId, { resource_type: "raw" });
          console.log("🗑️ Deleted old PDF from Cloudinary:", publicId);
        }
      } catch (cloudError) {
        console.error("⚠️ Error deleting old PDF:", cloudError.message);
      }
    }

    // ✅ File sudah otomatis ke-upload ke Cloudinary by multer
    const pdfUrl = req.file.path; // Full Cloudinary URL
    const cloudinaryId = req.file.filename; // Cloudinary public_id

    console.log("✅ PDF uploaded to Cloudinary:");
    console.log("   URL:", pdfUrl);
    console.log("   ID:", cloudinaryId);

    // ✅ Update database dengan URL Cloudinary
    await db.query(
      `UPDATE surat_numbers 
       SET pdf_url = ?, pdf_uploaded_at = NOW()
       WHERE id = ?`,
      [pdfUrl, id] // ✅ GANTI surat_id jadi id
    );

    console.log(`✅ PDF uploaded for surat ID: ${id}`); // ✅ GANTI surat_id jadi id

    res.json({
      success: true,
      message: "PDF berhasil diupload",
      pdfUrl,
      cloudinaryId,
    });
  } catch (error) {
    console.error("❌ Error uploading PDF:", error);
    res.status(500).json({
      success: false,
      message: "Error uploading PDF: " + error.message,
    });
  }
};

// ✅ Download/View PDF - CLOUDINARY VERSION
exports.getPDF = async (req, res) => {
  try {
    const { id } = req.params;

    console.log("📥 Get PDF Request for ID:", id);

    const [surat] = await db.query("SELECT pdf_url, nomor_surat FROM surat_numbers WHERE id = ?", [id]);

    if (!surat || surat.length === 0) {
      console.log("❌ Surat not found");
      return res.status(404).json({
        success: false,
        message: "Surat tidak ditemukan",
      });
    }

    const suratData = surat[0];
    console.log("📄 Surat data:", suratData);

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
    res.setHeader("Content-Disposition", `inline; filename="${suratData.nomor_surat}.pdf"`);
    res.setHeader("Content-Length", response.data.byteLength);
    res.send(Buffer.from(response.data));
  } catch (error) {
    console.error("❌ Error getting PDF:", error.message);
    console.error("Stack:", error.stack);

    res.status(500).json({
      success: false,
      message: "Error getting PDF: " + error.message,
    });
  }
};

// ✅ Delete PDF - CLOUDINARY VERSION
exports.deletePDF = async (req, res) => {
  try {
    const { id } = req.params;
    const [surat] = await db.query("SELECT pdf_url FROM surat_numbers WHERE id = ?", [id]);

    if (!surat || surat.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Surat tidak ditemukan",
      });
    }

    const pdfUrl = surat[0].pdf_url;

    // ✅ Hapus dari Cloudinary
    if (pdfUrl && pdfUrl.includes("cloudinary.com")) {
      try {
        const urlParts = pdfUrl.split("/");
        const uploadIndex = urlParts.indexOf("upload");

        if (uploadIndex !== -1 && urlParts.length > uploadIndex + 1) {
          const publicIdParts = urlParts.slice(uploadIndex + 2);
          const publicIdWithExt = publicIdParts.join("/");
          const publicId = publicIdWithExt.split(".")[0];

          await cloudinary.uploader.destroy(publicId, { resource_type: "raw" });
          console.log("✅ Deleted PDF from Cloudinary:", publicId);
        }
      } catch (cloudError) {
        console.error("⚠️ Error deleting from Cloudinary:", cloudError.message);
      }
    }

    // ✅ Update database
    await db.query(
      `UPDATE surat_numbers 
       SET pdf_url = NULL, pdf_uploaded_at = NULL 
       WHERE id = ?`,
      [id]
    );

    res.json({
      success: true,
      message: "PDF berhasil dihapus",
    });
  } catch (error) {
    console.error("❌ Error deleting PDF:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting PDF: " + error.message,
    });
  }
};

// ✅ Get Counter Info
exports.getCounterInfo = async (req, res) => {
  try {
    const { year } = req.query;
    const currentYear = year || new Date().getFullYear();

    const [counters] = await db.query(
      `SELECT division, type, month, year, counter 
       FROM surat_counter 
       WHERE year = ? AND division = 'GLOBAL'
       ORDER BY type, month`,
      [currentYear]
    );

    res.json({
      success: true,
      counters,
      year: currentYear,
    });
  } catch (error) {
    console.error("❌ Error fetching counter info:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching counter info: " + error.message,
    });
  }
};

// ✅ Get Arsip Surat per Tahun - WITH DIVISION FILTER
exports.getArsip = async (req, res) => {
  try {
    const { limit = 100, page = 1, year, type, division } = req.query;
    const { division: userDivision } = req.user;
    const offset = (page - 1) * limit;

    const isAdminHR = req.user.username === "admin_hr";

    if (!year) {
      return res.status(400).json({
        success: false,
        message: "Tahun harus diisi",
      });
    }

    // Query dengan filter tahun (termasuk yang deleted untuk arsip)
    let query = `SELECT s.*, u.username, u.division as user_division
                 FROM surat_numbers s
                 JOIN users u ON s.created_by = u.id
                 WHERE s.year = ?`;

    let countQuery = `SELECT COUNT(*) as count FROM surat_numbers s
                      JOIN users u ON s.created_by = u.id
                      WHERE s.year = ?`;

    let params = [year];
    let countParams = [year];

    // Filter berdasarkan division user (kecuali HR bisa lihat semua)
    if (!isAdminHR) {
      query += ` AND s.division = ?`;
      countQuery += ` AND s.division = ?`;
      params.push(userDivision);
      countParams.push(userDivision);
    }

    // Filter berdasarkan type
    if (type && type !== "all") {
      query += ` AND s.type = ?`;
      countQuery += ` AND s.type = ?`;
      params.push(type);
      countParams.push(type);
    }

    // ✅ NEW: Filter berdasarkan division dari frontend (untuk filter departemen)
    if (division && division !== "all") {
      query += ` AND s.division = ?`;
      countQuery += ` AND s.division = ?`;
      params.push(division);
      countParams.push(division);
    }

    query += ` ORDER BY s.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    console.log("📂 Arsip Query:", query);
    console.log("📊 Arsip Params:", params);
    console.log("👤 User Division:", userDivision, "Is Admin HR:", isAdminHR);
    console.log("🏢 Filter Division:", division || "all");

    const [history] = await db.query(query, params);
    const [total] = await db.query(countQuery, countParams);

    res.json({
      success: true,
      history,
      total: total[0].count,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total[0].count / limit),
      year: year,
    });
  } catch (error) {
    console.error("❌ Error fetching arsip:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching arsip: " + error.message,
    });
  }
};

// Generate Surat Keterangan Kerja (Paklaring / Aktif Kerja)
exports.generateSketKerja = async (req, res) => {
  try {
    const { nomor_surat, karyawan_id, jenis_surat, keperluan_surat } = req.body;

    console.log("📝 Generate Sket Kerja:", { nomor_surat, karyawan_id, jenis_surat, keperluan_surat });

    if (!nomor_surat || !karyawan_id || !jenis_surat) {
      return res.status(400).json({
        success: false,
        message: "Nomor surat, karyawan, dan jenis surat harus diisi",
      });
    }

    if (!["paklaring", "aktif_kerja"].includes(jenis_surat)) {
      return res.status(400).json({
        success: false,
        message: "Jenis surat tidak valid",
      });
    }

    if (jenis_surat === "aktif_kerja" && !keperluan_surat) {
      return res.status(400).json({
        success: false,
        message: "Keperluan surat harus diisi untuk Surat Aktif Kerja",
      });
    }

    const [karyawan] = await db.query(
      `SELECT id, nik, nama, departemen, jabatan, join_company 
       FROM karyawan WHERE id = ?`,
      [karyawan_id]
    );

    if (!karyawan || karyawan.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Karyawan tidak ditemukan",
      });
    }

    const karyawanData = karyawan[0];
    console.log("👤 Karyawan Found:", karyawanData);

    const PizZip = require("pizzip");
    const Docxtemplater = require("docxtemplater");
    const fs = require("fs");
    const path = require("path");
    const libre = require("libreoffice-convert");
    const { promisify } = require("util");
    const libreConvert = promisify(libre.convert);

    const templateName = jenis_surat === "paklaring" ? "template_paklaring.docx" : "template_aktif_kerja.docx";
    const templatePath = path.join(__dirname, "../templates", templateName);

    if (!fs.existsSync(templatePath)) {
      return res.status(404).json({
        success: false,
        message: `Template ${templateName} tidak ditemukan`,
      });
    }

    const content = fs.readFileSync(templatePath, "binary");
    const zip = new PizZip(content);
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    });

    const formatDate = (dateString) => {
      if (!dateString) return "-";
      const date = new Date(dateString);
      const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
      return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
    };

    const today = new Date();
    const tanggalSurat = formatDate(today);
    const tanggalKeluar = formatDate(today);

    const templateData = {
      nomor_surat: nomor_surat,
      nama: karyawanData.nama || "-",
      nik: karyawanData.nik || "-",
      departemen: karyawanData.departemen || "-",
      jabatan: karyawanData.jabatan || "-",
      tanggal_masuk: formatDate(karyawanData.join_company),
      tanggal_surat: tanggalSurat,
      tanggal_keluar: tanggalKeluar,
      keperluan_surat: keperluan_surat || "-",
    };

    console.log("📊 Template Data:", templateData);

    doc.render(templateData);

    // Generate DOCX Buffer
    const docxBuffer = doc.getZip().generate({
      type: "nodebuffer",
      compression: "DEFLATE",
    });

    // ✅ CONVERT DOCX TO PDF
    console.log("🔄 Converting DOCX to PDF...");
    const pdfBuffer = await libreConvert(docxBuffer, ".pdf", undefined);
    console.log("✅ PDF conversion successful!");

    const jenisLabel = jenis_surat === "paklaring" ? "Paklaring" : "Aktif_Kerja";
    const namaFile = (karyawanData.nama || "Karyawan").replace(/\s+/g, "_");
    const nomorFile = nomor_surat.replace(/\//g, "_");
    const filename = `Surat_${jenisLabel}_${namaFile}_${nomorFile}.pdf`;

    // ✅ Set headers untuk PDF
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(pdfBuffer);

    console.log(`✅ PDF Surat generated for ${karyawanData.nama}`);
  } catch (error) {
    console.error("❌ Error:", error);
    console.error("Stack:", error.stack);
    res.status(500).json({
      success: false,
      message: "Error generating surat: " + error.message,
    });
  }
};

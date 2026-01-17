const db = require("../config/database");
const path = require("path");
const { generatePDFFromDocx } = require("../utils/docxToPdf");

// ============================================
// PESERTA MAGANG - CRUD
// ============================================

// Get All Peserta Magang
exports.getPesertaMagang = async (req, res) => {
  try {
    const { status, search, limit = 15, page = 1 } = req.query;
    const offset = (page - 1) * limit;

    let query = `SELECT pm.*, 
                 pm.asal_instansi as asal_institusi,
                 pm.jurusan as program_studi,
                 pm.divisi_penempatan as posisi_dept,
                 u.username as created_by_name
                 FROM peserta_magang pm
                 LEFT JOIN users u ON pm.created_by = u.id
                 WHERE 1=1`;

    let countQuery = `SELECT COUNT(*) as count FROM peserta_magang WHERE 1=1`;
    let params = [];
    let countParams = [];

    if (status) {
      query += ` AND pm.status = ?`;
      countQuery += ` AND status = ?`;
      params.push(status);
      countParams.push(status);
    }

    if (search) {
      const searchTerm = `%${search}%`;
      query += ` AND (pm.nama LIKE ? OR pm.asal_instansi LIKE ? OR pm.nim LIKE ?)`;
      countQuery += ` AND (nama LIKE ? OR asal_instansi LIKE ? OR nim LIKE ?)`;
      params.push(searchTerm, searchTerm, searchTerm);
      countParams.push(searchTerm, searchTerm, searchTerm);
    }

    query += ` ORDER BY pm.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const [peserta] = await db.query(query, params);
    const [total] = await db.query(countQuery, countParams);

    res.json({
      success: true,
      data: peserta,
      total: total[0].count,
      page: parseInt(page),
      totalPages: Math.ceil(total[0].count / limit),
    });
  } catch (error) {
    console.error("❌ Error fetching peserta magang:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching peserta magang: " + error.message,
    });
  }
};

// Get Single Peserta Magang
exports.getPesertaMagangById = async (req, res) => {
  try {
    const { id } = req.params;

    const [peserta] = await db.query(
      `SELECT pm.*, 
       pm.asal_instansi as asal_institusi,
       pm.jurusan as program_studi,
       pm.divisi_penempatan as posisi_dept,
       u.username as created_by_name
       FROM peserta_magang pm
       LEFT JOIN users u ON pm.created_by = u.id
       WHERE pm.id = ?`,
      [id]
    );

    if (peserta.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Peserta magang tidak ditemukan",
      });
    }

    res.json({
      success: true,
      data: peserta[0],
    });
  } catch (error) {
    console.error("❌ Error fetching peserta magang:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching peserta magang: " + error.message,
    });
  }
};

// Create Peserta Magang
exports.createPesertaMagang = async (req, res) => {
  try {
    const { nama, nim, asal_instansi, asal_institusi, jurusan, program_studi, email, no_hp, periode_mulai, periode_selesai, divisi_penempatan, posisi_dept, pembimbing, alamat, pic_sekolah } = req.body;
    const { id: userId } = req.user;

    const asalInstansi = asal_institusi || asal_instansi;
    const programStudi = program_studi || jurusan;
    const divisiPenempatan = divisi_penempatan || posisi_dept;

    if (!nama || !asalInstansi || !periode_mulai || !periode_selesai) {
      return res.status(400).json({
        success: false,
        message: "Nama, asal instansi, dan periode harus diisi",
      });
    }

    const [result] = await db.query(
      `INSERT INTO peserta_magang 
  (nama, nim, asal_instansi, jurusan, email, no_hp, 
    periode_mulai, periode_selesai, divisi_penempatan, pembimbing, alamat, pic_sekolah, created_by, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [nama, nim, asalInstansi, programStudi, email, no_hp, periode_mulai, periode_selesai, divisiPenempatan, pembimbing, alamat, pic_sekolah, userId, "aktif"]
    );

    res.json({
      success: true,
      message: "Peserta magang berhasil ditambahkan",
      id: result.insertId,
    });
  } catch (error) {
    console.error("❌ Error creating peserta magang:", error);
    res.status(500).json({
      success: false,
      message: "Error creating peserta magang: " + error.message,
    });
  }
};

// Update Peserta Magang
exports.updatePesertaMagang = async (req, res) => {
  try {
    const { id } = req.params;
    const { nama, nim, asal_instansi, asal_institusi, jurusan, program_studi, email, no_hp, periode_mulai, periode_selesai, status, divisi_penempatan, posisi_dept, pembimbing, alamat, pic_sekolah } = req.body;

    const asalInstansi = asal_institusi || asal_instansi;
    const programStudi = program_studi || jurusan;
    const divisiPenempatan = divisi_penempatan || posisi_dept;

    await db.query(
      `UPDATE peserta_magang 
       SET nama = ?, nim = ?, asal_instansi = ?, jurusan = ?, email = ?, no_hp = ?,
           periode_mulai = ?, periode_selesai = ?, status = ?, 
           divisi_penempatan = ?, pembimbing = ?,
           alamat = ?, pic_sekolah = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [nama, nim, asalInstansi, programStudi, email, no_hp, periode_mulai, periode_selesai, status, divisiPenempatan, pembimbing, alamat, pic_sekolah, id]
    );

    res.json({
      success: true,
      message: "Peserta magang berhasil diupdate",
    });
  } catch (error) {
    console.error("❌ Error updating peserta magang:", error);
    res.status(500).json({
      success: false,
      message: "Error updating peserta magang: " + error.message,
    });
  }
};

// Delete Peserta Magang
exports.deletePesertaMagang = async (req, res) => {
  try {
    const { id } = req.params;

    const [peserta] = await db.query("SELECT * FROM peserta_magang WHERE id = ?", [id]);

    if (peserta.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Peserta magang tidak ditemukan",
      });
    }

    await db.query("DELETE FROM peserta_magang WHERE id = ?", [id]);

    res.json({
      success: true,
      message: "Peserta magang berhasil dihapus",
    });
  } catch (error) {
    console.error("❌ Error deleting peserta magang:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting peserta magang: " + error.message,
    });
  }
};

// Import Excel
exports.importPesertaMagang = async (req, res) => {
  try {
    const { data } = req.body;
    const { id: userId } = req.user;

    if (!data || !Array.isArray(data) || data.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Data Excel tidak valid",
      });
    }

    const errors = [];
    const success = [];

    await db.query("START TRANSACTION");

    for (let i = 0; i < data.length; i++) {
      try {
        const row = data[i];

        if (!row.nama || !row.asal_instansi || !row.periode_mulai || !row.periode_selesai) {
          errors.push({
            row: i + 1,
            message: "Nama, asal instansi, dan periode harus diisi",
          });
          continue;
        }

        await db.query(
          `INSERT INTO peserta_magang 
           (nama, asal_instansi, jurusan, nim, email, no_hp, 
            periode_mulai, periode_selesai, divisi_penempatan, pembimbing, created_by, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'aktif')`,
          [row.nama, row.asal_instansi, row.jurusan || null, row.nim || null, row.email || null, row.no_hp || null, row.periode_mulai, row.periode_selesai, row.divisi_penempatan || null, row.pembimbing || null, userId]
        );

        success.push(i + 1);
      } catch (error) {
        errors.push({
          row: i + 1,
          message: error.message,
        });
      }
    }

    await db.query("COMMIT");

    res.json({
      success: true,
      message: `Berhasil import ${success.length} dari ${data.length} data`,
      imported: success.length,
      total: data.length,
      errors: errors.length > 0 ? errors : null,
    });
  } catch (error) {
    await db.query("ROLLBACK");
    console.error("❌ Error importing peserta magang:", error);
    res.status(500).json({
      success: false,
      message: "Error importing peserta magang: " + error.message,
    });
  }
};

// ============================================
// SURAT PENERIMAAN - CRUD
// ============================================

// Get All Surat Penerimaan
exports.getSuratPenerimaan = async (req, res) => {
  try {
    const { limit = 50, page = 1 } = req.query;
    const offset = (page - 1) * limit;

    const query = `
      SELECT sp.*, pm.nama as nama_peserta, pm.nim, pm.asal_instansi
      FROM surat_penerimaan_magang sp
      LEFT JOIN peserta_magang pm ON sp.peserta_magang_id = pm.id
      ORDER BY sp.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const countQuery = `SELECT COUNT(*) as count FROM surat_penerimaan_magang`;

    const [surat] = await db.query(query, [parseInt(limit), parseInt(offset)]);
    const [total] = await db.query(countQuery);

    res.json({
      success: true,
      data: surat,
      total: total[0].count,
      page: parseInt(page),
      totalPages: Math.ceil(total[0].count / limit),
    });
  } catch (error) {
    console.error("❌ Error fetching surat penerimaan:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching surat penerimaan: " + error.message,
    });
  }
};

// Create Surat Penerimaan
exports.createSuratPenerimaan = async (req, res) => {
  try {
    const { peserta_ids, peserta_magang_id, nomor_surat, tanggal_surat, nomor_surat_permohonan, program_studi, instansi, periode_magang, lokasi_magang } = req.body;
    const { id: userId } = req.user;

    let pesertaIds = [];
    if (peserta_ids && Array.isArray(peserta_ids)) {
      pesertaIds = peserta_ids;
    } else if (peserta_magang_id) {
      pesertaIds = [peserta_magang_id];
    }

    if (pesertaIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Peserta harus dipilih",
      });
    }

    if (!nomor_surat || !tanggal_surat) {
      return res.status(400).json({
        success: false,
        message: "Nomor surat dan tanggal harus diisi",
      });
    }

    let successCount = 0;
    for (const peserta_id of pesertaIds) {
      await db.query(
        `INSERT INTO surat_penerimaan_magang 
        (peserta_magang_id, nomor_surat, tanggal_surat, nomor_surat_permohonan,
         program_studi, instansi, periode_magang, lokasi_magang, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [peserta_id, nomor_surat, tanggal_surat, nomor_surat_permohonan, program_studi, instansi, periode_magang, lokasi_magang, userId]
      );
      successCount++;
    }

    res.json({
      success: true,
      message: `Surat penerimaan berhasil dibuat untuk ${successCount} peserta`,
    });
  } catch (error) {
    console.error("❌ Error creating surat penerimaan:", error);
    res.status(500).json({
      success: false,
      message: "Error creating surat penerimaan: " + error.message,
    });
  }
};

// Get Surat Penerimaan by Peserta ID
exports.getSuratPenerimaanByPeserta = async (req, res) => {
  try {
    const { peserta_id } = req.params;

    const [surat] = await db.query(
      `SELECT * FROM surat_penerimaan_magang 
       WHERE peserta_magang_id = ? 
       ORDER BY created_at DESC 
       LIMIT 1`,
      [peserta_id]
    );

    if (surat.length === 0) {
      return res.json({
        success: true,
        data: null,
        message: "Belum ada surat penerimaan untuk peserta ini",
      });
    }

    res.json({
      success: true,
      data: surat[0],
    });
  } catch (error) {
    console.error("❌ Error fetching surat penerimaan:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching surat penerimaan: " + error.message,
    });
  }
};

// ============================================
// SURAT PENERIMAAN - PDF GENERATION
// ============================================

// Generate PDF Surat Penerimaan + Auto Save (Prevent Duplicate)
exports.generatePDFSuratPenerimaan = async (req, res) => {
  try {
    const { peserta_id } = req.params;
    const { id: userId } = req.user;

    console.log("📝 Generate PDF Surat Penerimaan for peserta_id:", peserta_id);

    // Get data peserta
    const [peserta] = await db.query(
      `SELECT pm.*, 
       pm.asal_instansi as asal_institusi,
       pm.jurusan as program_studi,
       pm.divisi_penempatan as departemen
       FROM peserta_magang pm
       WHERE pm.id = ?`,
      [peserta_id]
    );

    if (peserta.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Peserta tidak ditemukan",
      });
    }

    const pesertaData = peserta[0];

    // Check if already exists in database
    const [suratDB] = await db.query(
      `SELECT * FROM surat_penerimaan_magang 
       WHERE peserta_magang_id = ? 
       ORDER BY created_at DESC LIMIT 1`,
      [peserta_id]
    );

    let suratData;

    // If exists, use from database
    if (suratDB.length > 0) {
      suratData = suratDB[0];
      console.log("✅ Using existing surat data from database (no duplicate)");
    }
    // If NOT exists, use from body and AUTO-SAVE
    else if (req.body && req.body.nomor_surat) {
      suratData = req.body;

      try {
        // AUTO SAVE: Save to database (first time only)
        const [insertResult] = await db.query(
          `INSERT INTO surat_penerimaan_magang 
          (peserta_magang_id, nomor_surat, tanggal_surat, nomor_surat_permohonan,
           program_studi, instansi, periode_magang, lokasi_magang, created_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            peserta_id,
            suratData.nomor_surat,
            suratData.tanggal_surat,
            suratData.nomor_surat_permohonan || null,
            suratData.program_studi || pesertaData.program_studi,
            suratData.instansi || pesertaData.asal_institusi,
            suratData.periode_magang || null,
            suratData.lokasi_magang || "PT Putra Taro Paloma - Jl. Pancasila IV, Desa Cicadas, Gn. Putri, Bogor",
            userId,
          ]
        );

        console.log(`✅ Surat Penerimaan auto-saved (FIRST TIME) with ID: ${insertResult.insertId}`);
      } catch (saveError) {
        console.error("⚠️ Error auto-saving surat penerimaan:", saveError);
      }
    }
    // No data from DB and no data from body
    else {
      return res.status(404).json({
        success: false,
        message: "Data surat penerimaan tidak lengkap. Silakan isi form terlebih dahulu.",
      });
    }

    // Prepare data for template
    const data = {
      tanggal_surat: new Date(suratData.tanggal_surat).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }),
      nomor_surat: suratData.nomor_surat,
      program_studi: suratData.program_studi || pesertaData.program_studi || "-",
      instansi: suratData.instansi || pesertaData.asal_institusi,
      nomor_surat_permohonan: suratData.nomor_surat_permohonan || "",
      nama_peserta: pesertaData.nama,
      nim: pesertaData.nim || "-",
      periode_magang: suratData.periode_magang || "",
      lokasi_magang: suratData.lokasi_magang || "PT Putra Taro Paloma - Jl. Pancasila IV, Desa Cicadas, Gn. Putri, Bogor",
    };

    console.log("🔍 Data for template:", data);

    // Generate PDF
    const templatePath = path.join(__dirname, "../templates/surat-penerimaan-magang.docx");
    const pdfBuffer = await generatePDFFromDocx(templatePath, data);

    // Send PDF
    const fileName = `Surat-Penerimaan-Magang-${pesertaData.nama.replace(/ /g, "-")}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Length", pdfBuffer.length);

    res.send(pdfBuffer);

    console.log("✅ PDF Surat Penerimaan sent:", fileName);
  } catch (error) {
    console.error("❌ Error generating PDF Surat Penerimaan:", error);
    res.status(500).json({
      success: false,
      message: "Gagal generate PDF: " + error.message,
    });
  }
};

// ============================================
// SURAT PENYELESAIAN - CRUD
// ============================================

// Get All Surat Penyelesaian
exports.getSuratPenyelesaian = async (req, res) => {
  try {
    const { limit = 50, page = 1 } = req.query;
    const offset = (page - 1) * limit;

    const query = `
      SELECT sp.*, pm.nama as nama_peserta, pm.nim, pm.asal_instansi
      FROM surat_penyelesaian_magang sp
      LEFT JOIN peserta_magang pm ON sp.peserta_magang_id = pm.id
      ORDER BY sp.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const countQuery = `SELECT COUNT(*) as count FROM surat_penyelesaian_magang`;

    const [surat] = await db.query(query, [parseInt(limit), parseInt(offset)]);
    const [total] = await db.query(countQuery);

    res.json({
      success: true,
      data: surat,
      total: total[0].count,
      page: parseInt(page),
      totalPages: Math.ceil(total[0].count / limit),
    });
  } catch (error) {
    console.error("❌ Error fetching surat penyelesaian:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching surat penyelesaian: " + error.message,
    });
  }
};

// Create Surat Penyelesaian
exports.createSuratPenyelesaian = async (req, res) => {
  try {
    const { peserta_magang_id, nomor_surat, tanggal_surat, nomor_surat_permohonan } = req.body;
    const { id: userId } = req.user;

    if (!peserta_magang_id || !nomor_surat || !tanggal_surat) {
      return res.status(400).json({
        success: false,
        message: "Peserta, nomor surat, dan tanggal harus diisi",
      });
    }

    const [result] = await db.query(
      `INSERT INTO surat_penyelesaian_magang 
      (peserta_magang_id, nomor_surat, tanggal_surat, nomor_surat_permohonan, created_by)
      VALUES (?, ?, ?, ?, ?)`,
      [peserta_magang_id, nomor_surat, tanggal_surat, nomor_surat_permohonan, userId]
    );

    // Update status peserta menjadi 'selesai'
    await db.query(`UPDATE peserta_magang SET status = 'selesai' WHERE id = ?`, [peserta_magang_id]);

    res.json({
      success: true,
      message: "Surat penyelesaian berhasil dibuat",
      id: result.insertId,
    });
  } catch (error) {
    console.error("❌ Error creating surat penyelesaian:", error);
    res.status(500).json({
      success: false,
      message: "Error creating surat penyelesaian: " + error.message,
    });
  }
};

// Get Surat Penyelesaian by Peserta ID
exports.getSuratPenyelesaianByPeserta = async (req, res) => {
  try {
    const { peserta_id } = req.params;

    const [surat] = await db.query(
      `SELECT * FROM surat_penyelesaian_magang 
       WHERE peserta_magang_id = ? 
       ORDER BY created_at DESC 
       LIMIT 1`,
      [peserta_id]
    );

    if (surat.length === 0) {
      return res.json({
        success: true,
        data: null,
        message: "Belum ada surat penyelesaian untuk peserta ini",
      });
    }

    res.json({
      success: true,
      data: surat[0],
    });
  } catch (error) {
    console.error("❌ Error fetching surat penyelesaian:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching surat penyelesaian: " + error.message,
    });
  }
};

// ============================================
// SURAT PENYELESAIAN - PDF GENERATION
// ============================================

// Generate PDF Surat Penyelesaian + Auto Save (Prevent Duplicate)
exports.generatePDFSuratPenyelesaian = async (req, res) => {
  try {
    const { peserta_id } = req.params;
    const { id: userId } = req.user;

    console.log("📝 Generate PDF Surat Penyelesaian for peserta_id:", peserta_id);

    // Get data peserta
    const [peserta] = await db.query(
      `SELECT pm.*, 
       pm.asal_instansi as asal_institusi,
       pm.jurusan as program_studi,
       pm.divisi_penempatan as departemen
       FROM peserta_magang pm
       WHERE pm.id = ?`,
      [peserta_id]
    );

    if (peserta.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Peserta tidak ditemukan",
      });
    }

    const pesertaData = peserta[0];

    // Check if already exists in database
    const [suratPenyelesaianDB] = await db.query(
      `SELECT * FROM surat_penyelesaian_magang 
       WHERE peserta_magang_id = ? 
       ORDER BY created_at DESC LIMIT 1`,
      [peserta_id]
    );

    let suratData;

    // If exists, use from database
    if (suratPenyelesaianDB.length > 0) {
      suratData = suratPenyelesaianDB[0];
      console.log("✅ Using existing surat penyelesaian from database (no duplicate)");
    }
    // If NOT exists, use from body and AUTO-SAVE
    else if (req.body && req.body.nomor_surat) {
      suratData = req.body;

      try {
        // AUTO SAVE: Save to database (first time only)
        const [insertResult] = await db.query(
          `INSERT INTO surat_penyelesaian_magang 
          (peserta_magang_id, nomor_surat, tanggal_surat, nomor_surat_permohonan, created_by)
          VALUES (?, ?, ?, ?, ?)`,
          [peserta_id, suratData.nomor_surat, suratData.tanggal_surat, suratData.nomor_surat_permohonan || null, userId]
        );

        // Update status peserta menjadi 'selesai'
        await db.query(`UPDATE peserta_magang SET status = 'selesai' WHERE id = ?`, [peserta_id]);

        console.log(`✅ Surat Penyelesaian auto-saved (FIRST TIME) with ID: ${insertResult.insertId}`);
      } catch (saveError) {
        console.error("⚠️ Error auto-saving surat penyelesaian:", saveError);
      }
    }
    // No data from DB and no data from body
    else {
      return res.status(404).json({
        success: false,
        message: "Data surat penyelesaian tidak lengkap. Silakan isi form terlebih dahulu.",
      });
    }

    // Get surat penerimaan untuk ambil periode_magang
    const [suratPenerimaan] = await db.query(
      `SELECT periode_magang FROM surat_penerimaan_magang 
       WHERE peserta_magang_id = ? 
       ORDER BY created_at DESC LIMIT 1`,
      [peserta_id]
    );

    let durasi_magang = "6 bulan";
    let periode_lengkap = "";

    // Prioritas 1: Ambil dari surat_penerimaan_magang
    if (suratPenerimaan.length > 0 && suratPenerimaan[0].periode_magang) {
      const periodeString = suratPenerimaan[0].periode_magang;

      const matchBulan = periodeString.match(/(\d+)\s*Bulan/i);
      if (matchBulan) {
        durasi_magang = `${matchBulan[1]} bulan`;
      }

      const matchPeriode = periodeString.match(/\(([^)]+)\)/);
      if (matchPeriode) {
        periode_lengkap = matchPeriode[1];
      }
    }

    // Prioritas 2: Jika tidak ada surat penerimaan, ambil dari peserta_magang
    if (!periode_lengkap && pesertaData.periode_mulai && pesertaData.periode_selesai) {
      const tanggalMulai = new Date(pesertaData.periode_mulai).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      const tanggalSelesai = new Date(pesertaData.periode_selesai).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      periode_lengkap = `${tanggalMulai} - ${tanggalSelesai}`;

      const startDate = new Date(pesertaData.periode_mulai);
      const endDate = new Date(pesertaData.periode_selesai);
      const monthsDiff = Math.round((endDate - startDate) / (1000 * 60 * 60 * 24 * 30));
      if (monthsDiff > 0) {
        durasi_magang = `${monthsDiff} bulan`;
      }

      console.log("✅ Using periode from peserta_magang table");
    }

    // Prepare data for template
    const data = {
      tanggal_surat: new Date(suratData.tanggal_surat).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }),
      nomor_surat: suratData.nomor_surat,
      program_studi: pesertaData.program_studi || "-",
      instansi: pesertaData.asal_institusi,
      nomor_surat_permohonan: suratData.nomor_surat_permohonan || "",
      nama_peserta: pesertaData.nama,
      nim: pesertaData.nim || "-",
      durasi_magang: durasi_magang,
      periode_lengkap: periode_lengkap,
      lokasi_magang: "PT Putra Taro Paloma",
    };

    console.log("🔍 Data for template:", data);

    // Generate PDF
    const templatePath = path.join(__dirname, "../templates/surat-penyelesaian-magang.docx");
    const pdfBuffer = await generatePDFFromDocx(templatePath, data);

    // Send PDF
    const fileName = `Surat-Penyelesaian-Magang-${pesertaData.nama.replace(/ /g, "-")}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Length", pdfBuffer.length);

    res.send(pdfBuffer);

    console.log("✅ PDF Surat Penyelesaian sent:", fileName);
  } catch (error) {
    console.error("❌ Error generating PDF Surat Penyelesaian:", error);
    res.status(500).json({
      success: false,
      message: "Gagal generate PDF: " + error.message,
    });
  }
};

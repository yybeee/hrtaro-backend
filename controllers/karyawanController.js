const db = require("../config/database");
const ExcelJS = require("exceljs");

exports.getAllKaryawan = async (req, res) => {
  try {
    const { page = 1, limit = 50, search = "" } = req.query;
    const offset = (page - 1) * limit;

    // Build query dengan search
    let query = "SELECT * FROM karyawan WHERE 1=1";
    let countQuery = "SELECT COUNT(*) as total FROM karyawan WHERE 1=1";
    let params = [];
    let countParams = [];

    // Add search filter
    if (search && search.trim() !== "") {
      const searchTerm = `%${search.trim()}%`;
      query += " AND (nik LIKE ? OR nama LIKE ? OR departemen LIKE ? OR jabatan LIKE ?)";
      countQuery += " AND (nik LIKE ? OR nama LIKE ? OR departemen LIKE ? OR jabatan LIKE ?)";
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    // Add order and pagination
    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
    params.push(parseInt(limit), parseInt(offset));

    // Get total count
    const [countResult] = await db.query(countQuery, countParams);
    const total = countResult[0].total;

    // Get paginated data
    const [karyawan] = await db.query(query, params);

    res.json({
      success: true,
      data: karyawan,
      total: total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get Single Karyawan
exports.getKaryawanById = async (req, res) => {
  try {
    const { id } = req.params;
    const [karyawan] = await db.query("SELECT * FROM karyawan WHERE id = ?", [id]);

    if (karyawan.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Karyawan tidak ditemukan",
      });
    }

    res.json({
      success: true,
      data: karyawan[0],
    });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({
      success: false,
      message: "Error: " + error.message,
    });
  }
};

// Create Karyawan
exports.createKaryawan = async (req, res) => {
  try {
    const { nik, nama, departemen, jabatan, join_company, status_karyawan } = req.body;
    const { id: userId } = req.user;

    if (!nik || !nama) {
      return res.status(400).json({
        success: false,
        message: "NIK dan Nama harus diisi",
      });
    }

    // Cek NIK duplikat
    const [existing] = await db.query("SELECT id FROM karyawan WHERE nik = ?", [nik]);
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: "NIK sudah terdaftar",
      });
    }

    const [result] = await db.query(
      `INSERT INTO karyawan (nik, nama, departemen, jabatan, join_company, status_karyawan, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nik, nama, departemen, jabatan, join_company, status_karyawan || "Aktif", userId]
    );

    res.json({
      success: true,
      message: "Karyawan berhasil ditambahkan",
      id: result.insertId,
    });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({
      success: false,
      message: "Error: " + error.message,
    });
  }
};

// Update Karyawan
exports.updateKaryawan = async (req, res) => {
  try {
    const { id } = req.params;
    const { nik, nama, departemen, jabatan, join_company, status_karyawan } = req.body;

    await db.query(
      `UPDATE karyawan 
       SET nik = ?, nama = ?, departemen = ?, jabatan = ?, join_company = ?, status_karyawan = ?
       WHERE id = ?`,
      [nik, nama, departemen, jabatan, join_company, status_karyawan, id]
    );

    res.json({
      success: true,
      message: "Karyawan berhasil diupdate",
    });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({
      success: false,
      message: "Error: " + error.message,
    });
  }
};

// Delete Karyawan
exports.deleteKaryawan = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query("DELETE FROM karyawan WHERE id = ?", [id]);

    res.json({
      success: true,
      message: "Karyawan berhasil dihapus",
    });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({
      success: false,
      message: "Error: " + error.message,
    });
  }
};

// Import Excel - dengan auto mapping untuk berbagai format
exports.importExcel = async (req, res) => {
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

        // 🔍 AUTO-DETECT kolom dengan berbagai kemungkinan nama
        const nik = row["Employee"] || row["employee"] || row["NIK"] || row["nik"] || row["N"];
        const nama = row["Name"] || row["name"] || row["Nama"] || row["nama"];
        const departemen = row["DEPARTMEN"] || row["Departemen"] || row["departemen"] || row["Department"] || row["Dept"];
        const jabatan = row["Position"] || row["position"] || row["Jabatan"] || row["jabatan"] || row["Job Title"];

        // Join Company dengan berbagai format
        const joinCompany = row["Join Company (Effective Date)"] || row["Join Company"] || row["join_company"] || row["Join Date"] || row["Start Date"];

        // End Contract Date
        const endContract = row["End Contract Date"] || row["End Contract Da"] || row["end_contract"] || row["Contract End"];

        // Skip jika NIK atau Nama kosong
        if (!nik || !nama) {
          errors.push({ row: i + 1, message: "NIK dan Nama harus diisi" });
          continue;
        }

        // Parse tanggal jika dalam format Excel number
        const parseExcelDate = (dateValue) => {
          if (!dateValue) return null;

          // Jika sudah string format YYYY-MM-DD
          if (typeof dateValue === "string" && dateValue.match(/^\d{4}-\d{2}-\d{2}/)) {
            return dateValue.split(" ")[0]; // Ambil tanggal saja, buang waktu
          }

          // Jika string format lain (misal: 1/2/2013)
          if (typeof dateValue === "string" && dateValue.includes("/")) {
            const parts = dateValue.split("/");
            if (parts.length === 3) {
              const month = parts[0].padStart(2, "0");
              const day = parts[1].padStart(2, "0");
              const year = parts[2];
              return `${year}-${month}-${day}`;
            }
          }

          // Jika Excel date number (serial date)
          if (typeof dateValue === "number") {
            const excelEpoch = new Date(1900, 0, 1);
            const excelDate = new Date(excelEpoch.getTime() + (dateValue - 2) * 86400000);
            return excelDate.toISOString().split("T")[0];
          }

          return null;
        };

        const joinDate = parseExcelDate(joinCompany);
        const endDate = parseExcelDate(endContract);

        // Tentukan status berdasarkan end contract
        let status = "Aktif";
        if (endDate) {
          const contractEnd = new Date(endDate);
          const today = new Date();
          if (contractEnd < today) {
            status = "Resign";
          }
        }

        await db.query(
          `INSERT INTO karyawan (nik, nama, departemen, jabatan, join_company, end_contract, status_karyawan, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
           nama = VALUES(nama),
           departemen = VALUES(departemen),
           jabatan = VALUES(jabatan),
           join_company = VALUES(join_company),
           end_contract = VALUES(end_contract),
           status_karyawan = VALUES(status_karyawan)`,
          [String(nik).trim(), String(nama).trim(), departemen ? String(departemen).trim() : null, jabatan ? String(jabatan).trim() : null, joinDate, endDate, status, userId]
        );

        success.push(i + 1);
      } catch (error) {
        errors.push({ row: i + 1, message: error.message });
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
    console.error("Error:", error);
    res.status(500).json({
      success: false,
      message: "Error: " + error.message,
    });
  }
};

// 📥 Download Template Excel - FUNCTION YANG HILANG INI!
exports.downloadTemplate = async (req, res) => {
  try {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Template Karyawan");

    // Header columns
    worksheet.columns = [
      { header: "NIK", key: "nik", width: 15 },
      { header: "Nama", key: "nama", width: 30 },
      { header: "Departemen", key: "departemen", width: 20 },
      { header: "Jabatan", key: "jabatan", width: 20 },
      { header: "Join Company", key: "join_company", width: 15 },
      { header: "End Contract", key: "end_contract", width: 15 },
      { header: "Status", key: "status_karyawan", width: 12 },
    ];

    // Style header
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF4CAF50" },
    };
    worksheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };

    // Contoh data
    worksheet.addRow({
      nik: "12345",
      nama: "John Doe",
      departemen: "IT",
      jabatan: "Programmer",
      join_company: "2024-01-15",
      end_contract: "2025-01-15",
      status_karyawan: "Aktif",
    });

    worksheet.addRow({
      nik: "67890",
      nama: "Jane Smith",
      departemen: "HR",
      jabatan: "HR Manager",
      join_company: "2023-06-01",
      end_contract: "",
      status_karyawan: "Aktif",
    });

    // Set response headers untuk download
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", "attachment; filename=Template_Karyawan.xlsx");

    // Write ke response
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("Error generating template:", error);
    res.status(500).json({
      success: false,
      message: "Error: " + error.message,
    });
  }
};

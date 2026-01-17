const db = require("../config/database");

// ✅ Get Format Settings
exports.getFormatSettings = async (req, res) => {
  try {
    const [formats] = await db.query(`SELECT * FROM surat_format_settings ORDER BY FIELD(type, 'internal', 'eksternal', 'sket-kerja')`);

    res.json({
      success: true,
      formats,
    });
  } catch (error) {
    console.error("❌ Error fetching format settings:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching format settings: " + error.message,
    });
  }
};

// ✅ Update Format Settings
exports.updateFormatSettings = async (req, res) => {
  try {
    const { type } = req.params;
    const { company_prefix, division_format, type_code, description } = req.body;
    const { id: userId } = req.user;

    if (!type || !["internal", "eksternal", "sket-kerja"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Tipe surat tidak valid",
      });
    }

    if (!company_prefix || !type_code) {
      return res.status(400).json({
        success: false,
        message: "Company prefix dan type code harus diisi",
      });
    }

    const formatTemplate = `{nomor}/{company_prefix}-{division}/{type_code}/{month_roman}/{year}`;

    await db.query(
      `UPDATE surat_format_settings 
       SET company_prefix = ?, division_format = ?, type_code = ?, 
           format_template = ?, description = ?, updated_by = ?
       WHERE type = ?`,
      [company_prefix, division_format, type_code, formatTemplate, description, userId, type]
    );

    const preview = formatTemplate
      .replace("{nomor}", "001")
      .replace("{company_prefix}", company_prefix)
      .replace("{division}", division_format === "{division}" ? "HR&GA" : division_format)
      .replace("{type_code}", type_code)
      .replace("{month_roman}", "I")
      .replace("{year}", new Date().getFullYear());

    res.json({
      success: true,
      message: "Format nomor surat berhasil diupdate",
      preview,
    });
  } catch (error) {
    console.error("❌ Error updating format settings:", error);
    res.status(500).json({
      success: false,
      message: "Error updating format settings: " + error.message,
    });
  }
};

// ✅ Get Active Format
exports.getActiveFormat = async (type) => {
  try {
    const [formats] = await db.query("SELECT * FROM surat_format_settings WHERE type = ? AND is_active = 1 LIMIT 1", [type]);

    if (formats.length === 0) {
      return {
        company_prefix: "PTP",
        division_format: "{division}",
        type_code: type === "internal" ? "In" : type === "eksternal" ? "Eks" : "SKK",
        format_template: "{nomor}/{company_prefix}-{division}/{type_code}/{month_roman}/{year}",
      };
    }

    return formats[0];
  } catch (error) {
    console.error("❌ Error getting active format:", error);
    throw error;
  }
};

// ✅ Generate Nomor Surat - FIXED: Eksternal bisa diubah divisionnya
exports.generateNomorSurat = async (type, division, nomorUrut, month, year) => {
  try {
    const format = await exports.getActiveFormat(type);

    const monthRoman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
    const romanMonth = monthRoman[month - 1];

    let divisionToUse;
    if (format.division_format === "{division}") {
      // ✅ FIXED: Gunakan division dari user, tidak hardcode lagi
      divisionToUse = division;
    } else {
      divisionToUse = format.division_format;
    }

    const nomorSurat = format.format_template
      .replace("{nomor}", String(nomorUrut).padStart(3, "0"))
      .replace("{company_prefix}", format.company_prefix)
      .replace("{division}", divisionToUse)
      .replace("{type_code}", format.type_code)
      .replace("{month_roman}", romanMonth)
      .replace("{year}", year);

    return {
      nomorSurat,
      divisionUsed: divisionToUse,
    };
  } catch (error) {
    console.error("❌ Error generating nomor surat:", error);
    throw error;
  }
};

// ✅ Reset to Default - FIXED: Eksternal default ke HR&GA
exports.resetToDefault = async (req, res) => {
  try {
    const { type } = req.params;

    let defaultValues;
    switch (type) {
      case "internal":
        defaultValues = {
          company_prefix: "PTP",
          division_format: "{division}",
          type_code: "In",
        };
        break;
      case "eksternal":
        defaultValues = {
          company_prefix: "PTP",
          division_format: "HR&GA", // ✅ FIXED: Ubah dari "HR" ke "HR&GA"
          type_code: "Eks",
        };
        break;
      case "sket-kerja":
        defaultValues = {
          company_prefix: "PTP",
          division_format: "{division}",
          type_code: "SKK",
        };
        break;
      default:
        return res.status(400).json({
          success: false,
          message: "Tipe surat tidak valid",
        });
    }

    const formatTemplate = "{nomor}/{company_prefix}-{division}/{type_code}/{month_roman}/{year}";

    await db.query(
      `UPDATE surat_format_settings 
       SET company_prefix = ?, division_format = ?, type_code = ?, format_template = ?, updated_by = ?
       WHERE type = ?`,
      [defaultValues.company_prefix, defaultValues.division_format, defaultValues.type_code, formatTemplate, req.user.id, type]
    );

    res.json({
      success: true,
      message: "Format berhasil direset ke default",
    });
  } catch (error) {
    console.error("❌ Error resetting format:", error);
    res.status(500).json({
      success: false,
      message: "Error resetting format: " + error.message,
    });
  }
};

module.exports = exports;

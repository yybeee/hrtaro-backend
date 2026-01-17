const db = require("../config/database");
const { cloudinary } = require("../config/cloudinaryConfig");

// ✅ GET ALL SLIDERS
exports.getAllSliders = async (req, res) => {
  try {
    const [sliders] = await db.query("SELECT * FROM slider ORDER BY order_index ASC");

    res.json({
      success: true,
      sliders,
    });
  } catch (error) {
    console.error("Error fetching sliders:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching sliders: " + error.message,
    });
  }
};

// ✅ UPLOAD IMAGE (via Cloudinary)
exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Tidak ada file yang diupload",
      });
    }

    // ✅ File sudah otomatis ke-upload ke Cloudinary by multer
    const imageUrl = req.file.path; // Full Cloudinary URL
    const cloudinaryId = req.file.filename; // Cloudinary public_id

    console.log("✅ Image uploaded to Cloudinary:", imageUrl);

    res.json({
      success: true,
      imageUrl,
      cloudinaryId,
    });
  } catch (error) {
    console.error("Error uploading image:", error);
    res.status(500).json({
      success: false,
      message: "Error uploading image: " + error.message,
    });
  }
};

// ✅ CREATE SLIDER
exports.createSlider = async (req, res) => {
  try {
    const { title, description, image_url, order_index } = req.body;

    // Validasi
    if (!title || !image_url) {
      return res.status(400).json({
        success: false,
        message: "Title dan image_url harus diisi",
      });
    }

    // Get max order_index jika tidak disediakan
    let orderIndex = order_index;
    if (!orderIndex) {
      const [maxOrder] = await db.query("SELECT MAX(order_index) as max_order FROM slider");
      orderIndex = (maxOrder[0].max_order || 0) + 1;
    }

    // Insert ke database
    await db.query("INSERT INTO slider (title, description, image_url, order_index) VALUES (?, ?, ?, ?)", [title, description || "", image_url, orderIndex]);

    res.json({
      success: true,
      message: "Slider berhasil ditambahkan",
    });
  } catch (error) {
    console.error("Error creating slider:", error);
    res.status(500).json({
      success: false,
      message: "Error creating slider: " + error.message,
    });
  }
};

// ✅ UPDATE SLIDER
exports.updateSlider = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, image_url, order_index } = req.body;

    // Cek slider exists
    const [existing] = await db.query("SELECT * FROM slider WHERE id = ?", [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Slider tidak ditemukan",
      });
    }

    // Update
    await db.query("UPDATE slider SET title = ?, description = ?, image_url = ?, order_index = ? WHERE id = ?", [title, description, image_url, order_index, id]);

    res.json({
      success: true,
      message: "Slider berhasil diupdate",
    });
  } catch (error) {
    console.error("Error updating slider:", error);
    res.status(500).json({
      success: false,
      message: "Error updating slider: " + error.message,
    });
  }
};

// ✅ DELETE SLIDER (dengan hapus dari Cloudinary)
exports.deleteSlider = async (req, res) => {
  try {
    const { id } = req.params;

    // Cek slider exists dan ambil image_url
    const [sliders] = await db.query("SELECT image_url FROM slider WHERE id = ?", [id]);
    if (sliders.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Slider tidak ditemukan",
      });
    }

    const slider = sliders[0];

    // ✅ Hapus dari Cloudinary jika URL dari Cloudinary
    if (slider.image_url && slider.image_url.includes("cloudinary.com")) {
      try {
        const urlParts = slider.image_url.split("/");
        const uploadIndex = urlParts.indexOf("upload");

        if (uploadIndex !== -1 && urlParts.length > uploadIndex + 1) {
          const publicIdParts = urlParts.slice(uploadIndex + 2);
          const publicIdWithExt = publicIdParts.join("/");
          const publicId = publicIdWithExt.split(".")[0];

          await cloudinary.uploader.destroy(publicId);
          console.log("✅ Deleted image from Cloudinary:", publicId);
        }
      } catch (cloudError) {
        console.error("⚠️ Error deleting from Cloudinary:", cloudError.message);
      }
    }

    // Hapus dari database
    await db.query("DELETE FROM slider WHERE id = ?", [id]);

    // ✅ CARA BARU: Reorder dengan fetch semua data lalu update satu-satu
    const [remainingSliders] = await db.query("SELECT id FROM slider ORDER BY order_index ASC");

    // Update order_index untuk setiap slider
    for (let i = 0; i < remainingSliders.length; i++) {
      await db.query("UPDATE slider SET order_index = ? WHERE id = ?", [i + 1, remainingSliders[i].id]);
    }

    res.json({
      success: true,
      message: "Slider berhasil dihapus",
    });
  } catch (error) {
    console.error("Error deleting slider:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting slider: " + error.message,
    });
  }
};

// ✅ REORDER SLIDERS
exports.reorderSliders = async (req, res) => {
  try {
    const { sliders } = req.body; // Array of {id, order_index}

    if (!Array.isArray(sliders)) {
      return res.status(400).json({
        success: false,
        message: "Sliders harus berupa array",
      });
    }

    // Update order_index untuk setiap slider
    for (const slider of sliders) {
      await db.query("UPDATE slider SET order_index = ? WHERE id = ?", [slider.order_index, slider.id]);
    }

    res.json({
      success: true,
      message: "Urutan slider berhasil diupdate",
    });
  } catch (error) {
    console.error("Error reordering sliders:", error);
    res.status(500).json({
      success: false,
      message: "Error reordering sliders: " + error.message,
    });
  }
};

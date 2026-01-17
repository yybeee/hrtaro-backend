const express = require("express");
const router = express.Router();
const { uploadNews, cloudinary } = require("../config/cloudinaryConfig");
const db = require("../config/database");

// ==========================================
// 1. CREATE - Tambah berita baru
// ==========================================
router.post("/", async (req, res) => {
  try {
    const { title, excerpt, content, image, category, author, featured } = req.body;

    // Validasi
    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: "Title and content are required",
      });
    }

    const sql = `
      INSERT INTO news (title, excerpt, content, image, category, author, featured, published_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
    `;

    const [result] = await db.execute(sql, [title, excerpt || "", content, image || "", category || "Perusahaan", author || "Admin", featured ? 1 : 0]);

    console.log("✅ News created with ID:", result.insertId);

    res.json({
      success: true,
      message: "News created successfully",
      data: {
        id: result.insertId,
        title,
        excerpt,
        content,
        image,
        category,
        author,
        featured,
      },
    });
  } catch (error) {
    console.error("Create news error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create news",
      error: error.message,
    });
  }
});

// ==========================================
// 2. READ - Get semua berita
// ==========================================
router.get("/", async (req, res) => {
  try {
    const sql = `
      SELECT * FROM news 
      ORDER BY published_at DESC
    `;

    const [rows] = await db.execute(sql);

    console.log("✅ Retrieved", rows.length, "news items");

    res.json({
      success: true,
      message: "News retrieved successfully",
      data: rows.map((row) => ({
        id: row.id.toString(),
        title: row.title,
        excerpt: row.excerpt,
        content: row.content,
        image: row.image,
        category: row.category,
        author: row.author,
        featured: Boolean(row.featured),
        publishedAt: row.published_at,
      })),
    });
  } catch (error) {
    console.error("Get news error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve news",
      error: error.message,
    });
  }
});

// ==========================================
// 3. READ - Get berita by ID
// ==========================================
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const sql = `SELECT * FROM news WHERE id = ?`;
    const [rows] = await db.execute(sql, [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "News not found",
      });
    }

    const row = rows[0];
    res.json({
      success: true,
      message: "News retrieved successfully",
      data: {
        id: row.id.toString(),
        title: row.title,
        excerpt: row.excerpt,
        content: row.content,
        image: row.image,
        category: row.category,
        author: row.author,
        featured: Boolean(row.featured),
        publishedAt: row.published_at,
      },
    });
  } catch (error) {
    console.error("Get news by ID error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve news",
      error: error.message,
    });
  }
});

// ==========================================
// 4. UPDATE - Edit berita
// ==========================================
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { title, excerpt, content, image, category, author, featured } = req.body;

    // Cek apakah berita exists
    const checkSql = `SELECT id FROM news WHERE id = ?`;
    const [checkRows] = await db.execute(checkSql, [id]);

    if (checkRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "News not found",
      });
    }

    const sql = `
      UPDATE news 
      SET title = ?, excerpt = ?, content = ?, image = ?, 
          category = ?, author = ?, featured = ?
      WHERE id = ?
    `;

    await db.execute(sql, [title, excerpt || "", content, image || "", category || "Perusahaan", author || "Admin", featured ? 1 : 0, id]);

    console.log("✅ News updated:", id);

    res.json({
      success: true,
      message: "News updated successfully",
      data: {
        id,
        title,
        excerpt,
        content,
        image,
        category,
        author,
        featured,
      },
    });
  } catch (error) {
    console.error("Update news error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update news",
      error: error.message,
    });
  }
});

// ==========================================
// 5. DELETE - Hapus berita
// ==========================================
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Get image URL untuk delete dari Cloudinary
    const getSql = `SELECT image FROM news WHERE id = ?`;
    const [rows] = await db.execute(getSql, [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "News not found",
      });
    }

    // Delete dari database
    const deleteSql = `DELETE FROM news WHERE id = ?`;
    await db.execute(deleteSql, [id]);

    console.log("✅ News deleted:", id);

    // Optional: Delete gambar dari Cloudinary
    if (rows[0].image && rows[0].image.includes("cloudinary")) {
      try {
        // Extract public_id dari URL
        const urlParts = rows[0].image.split("/");
        const filename = urlParts[urlParts.length - 1].split(".")[0];
        const folder = "hr-taro/news";
        const publicId = `${folder}/${filename}`;

        await cloudinary.uploader.destroy(publicId);
        console.log("✅ Image deleted from Cloudinary:", publicId);
      } catch (cloudError) {
        console.log("⚠️ Cloudinary delete warning:", cloudError.message);
      }
    }

    res.json({
      success: true,
      message: "News deleted successfully",
    });
  } catch (error) {
    console.error("Delete news error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete news",
      error: error.message,
    });
  }
});

// ==========================================
// 6. UPLOAD IMAGE
// ==========================================
router.post("/upload-image", uploadNews.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    console.log("✅ Image uploaded:", req.file.path);

    res.json({
      success: true,
      message: "Image uploaded successfully",
      data: {
        url: req.file.path,
        public_id: req.file.filename,
        width: req.file.width || null,
        height: req.file.height || null,
        format: req.file.format || null,
        size: req.file.size,
      },
    });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to upload image",
      error: error.message,
    });
  }
});

// ==========================================
// 7. DELETE IMAGE (Optional)
// ==========================================
router.delete("/delete-image/:publicId", async (req, res) => {
  try {
    const publicId = req.params.publicId;
    const decodedPublicId = decodeURIComponent(publicId);

    const result = await cloudinary.uploader.destroy(decodedPublicId);

    if (result.result === "ok") {
      console.log("✅ Image deleted:", decodedPublicId);
      res.json({
        success: true,
        message: "Image deleted successfully",
        result: result,
      });
    } else {
      res.status(404).json({
        success: false,
        message: "Image not found or already deleted",
      });
    }
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete image",
      error: error.message,
    });
  }
});

// ==========================================
// 8. GET IMAGES (Optional - untuk gallery)
// ==========================================
router.get("/images", async (req, res) => {
  try {
    const result = await cloudinary.api.resources({
      type: "upload",
      prefix: "hr-taro/news",
      max_results: 100,
    });

    res.json({
      success: true,
      message: "Images retrieved successfully",
      data: result.resources.map((img) => ({
        url: img.secure_url,
        public_id: img.public_id,
        created_at: img.created_at,
        width: img.width,
        height: img.height,
        format: img.format,
        size: img.bytes,
      })),
    });
  } catch (error) {
    console.error("Get images error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve images",
      error: error.message,
    });
  }
});

// ==========================================
// Error handling middleware
// ==========================================
router.use((error, req, res, next) => {
  const multer = require("multer");

  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "File size too large. Maximum 5MB allowed.",
      });
    }
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error.message === "Only image files are allowed!") {
    return res.status(400).json({
      success: false,
      message: "Only image files are allowed!",
    });
  }

  next(error);
});

module.exports = router;

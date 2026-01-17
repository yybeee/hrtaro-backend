const Docxtemplater = require("docxtemplater");
const PizZip = require("pizzip");
const fs = require("fs");
const path = require("path");
const libre = require("libreoffice-convert");
const { promisify } = require("util");

const libreConvertAsync = promisify(libre.convert);

async function generatePDFFromDocx(templatePath, data) {
  try {
    console.log("📄 Reading DOCX template:", templatePath);

    // Check if template exists
    if (!fs.existsSync(templatePath)) {
      throw new Error(`Template not found: ${templatePath}`);
    }

    // 1. Read DOCX template
    const content = fs.readFileSync(templatePath, "binary");
    const zip = new PizZip(content);

    // 2. Load docxtemplater
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter: function (part) {
        console.warn(`⚠️  Missing value for: ${part.value}`);
        return ""; // Return empty string for missing values
      },
    });

    // 3. Fill template with data
    console.log("✍️  Filling template with data:", Object.keys(data));
    doc.render(data);

    // 4. Generate DOCX buffer
    const docxBuffer = doc.getZip().generate({
      type: "nodebuffer",
      compression: "DEFLATE",
    });

    console.log("🔄 Converting DOCX to PDF with LibreOffice...");

    // 5. Convert DOCX to PDF using LibreOffice
    const pdfBuffer = await libreConvertAsync(docxBuffer, ".pdf", undefined);

    console.log("✅ PDF generated successfully! Size:", pdfBuffer.length, "bytes");
    return pdfBuffer;
  } catch (error) {
    console.error("❌ Error generating PDF:", error.message);

    // More detailed error for template errors
    if (error.properties && error.properties.errors) {
      console.error("📋 Template errors:", JSON.stringify(error.properties.errors, null, 2));
    }

    throw error;
  }
}

module.exports = { generatePDFFromDocx };

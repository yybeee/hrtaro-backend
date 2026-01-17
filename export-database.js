require("dotenv").config();
const mysql = require("mysql2/promise");
const fs = require("fs");

async function exportDatabase() {
  try {
    console.log("🔄 Connecting to Railway database...");

    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      port: process.env.DB_PORT || 3306,
    });

    console.log("✅ Connected!");

    // Get table structure
    const [tables] = await connection.execute("SHOW TABLES");
    console.log("📋 Tables found:", tables.length);

    let sqlDump = `-- Railway Database Export
-- Generated: ${new Date().toISOString()}
-- Database: ${process.env.DB_NAME}

`;

    for (const table of tables) {
      const tableName = Object.values(table)[0];
      console.log(`📦 Exporting ${tableName}...`);

      // Get CREATE TABLE statement
      const [createTable] = await connection.execute(`SHOW CREATE TABLE ${tableName}`);
      sqlDump += `\n-- Table: ${tableName}\n`;
      sqlDump += `DROP TABLE IF EXISTS \`${tableName}\`;\n`;
      sqlDump += createTable[0]["Create Table"] + ";\n\n";

      // Get data
      const [rows] = await connection.execute(`SELECT * FROM ${tableName}`);

      if (rows.length > 0) {
        sqlDump += `-- Data for ${tableName}\n`;
        for (const row of rows) {
          const columns = Object.keys(row)
            .map((col) => `\`${col}\``)
            .join(", ");
          const values = Object.values(row)
            .map((val) => {
              if (val === null) return "NULL";
              if (typeof val === "string") return `'${val.replace(/'/g, "''")}'`;
              if (val instanceof Date) return `'${val.toISOString().slice(0, 19).replace("T", " ")}'`;
              return val;
            })
            .join(", ");
          sqlDump += `INSERT INTO \`${tableName}\` (${columns}) VALUES (${values});\n`;
        }
        sqlDump += "\n";
      }
    }

    await connection.end();

    // Save to file
    const filename = "railway_export.sql";
    fs.writeFileSync(filename, sqlDump);
    console.log(`✅ Export complete! File saved: ${filename}`);
  } catch (error) {
    console.error("❌ Export failed:", error);
  }
}

exportDatabase();

const XLSX = require("xlsx");
const path = require("path");

function inspect() {
  const filePath = path.join(__dirname, "../../category-upload/file-1779447689844-385276291.xlsx");
  console.log("Reading file:", filePath);
  
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json(sheet);
  
  console.log("Rows count:", data.length);
  if (data.length > 0) {
    console.log("First row:", JSON.stringify(data[0], null, 2));
    console.log("\nAll rows names, thumbnails, banners:");
    data.forEach((row, i) => {
      console.log(`Row ${i + 2}:`);
      Object.keys(row).forEach(key => {
        if (key.toLowerCase().includes("name") || key.toLowerCase().includes("thumb") || key.toLowerCase().includes("banner")) {
          console.log(`  ${key}: ${row[key]}`);
        }
      });
    });
  }
}

inspect();

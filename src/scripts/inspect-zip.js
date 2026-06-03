const AdmZip = require("adm-zip");
const path = require("path");

function inspect() {
  const filePath = path.join(__dirname, "../../category-upload/zip-1779447689845-869043823.zip");
  console.log("Reading file:", filePath);
  
  const zip = new AdmZip(filePath);
  const zipEntries = zip.getEntries();
  
  console.log("Total entries in zip:", zipEntries.length);
  zipEntries.forEach((entry, i) => {
    console.log(`Entry ${i + 1}: Name = "${entry.entryName}", isDirectory = ${entry.isDirectory}`);
  });
}

inspect();

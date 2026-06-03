const path = require('path');
const assert = require('assert');

// Mock zipEntries
const zipEntries = [
  { entryName: "images/Self care-Hair Oil -img 1.jpg" },
  { entryName: "images\\Self care-Hair Oil -img 2.JPG" },
  { entryName: "Self care-Hair Oil -img 3.png" },
  { entryName: "subfolder/image4" }
];

const findZipEntry = (filename) => {
  if (!filename) return null;
  let cleanName = filename.trim();
  try {
    cleanName = decodeURIComponent(cleanName);
  } catch (e) {}

  const normClean = cleanName.toLowerCase().replace(/\\/g, '/');

  // Case and slash insensitive matching
  let entry = zipEntries.find(e => {
    const normEntry = e.entryName.toLowerCase().replace(/\\/g, '/');
    return normEntry === normClean || normEntry.endsWith('/' + normClean);
  });
  if (entry) return entry;
  
  // Match without extensions
  const nameWithoutExt = cleanName.replace(/\.[^/.]+$/, "").toLowerCase();
  entry = zipEntries.find(e => {
    const entryBase = path.basename(e.entryName).replace(/\.[^/.]+$/, "").toLowerCase();
    return entryBase === nameWithoutExt;
  });
  return entry;
};

const formatImagePathFallback = (filename) => {
  if (!filename) return null;
  const clean = filename.trim();
  if (/^https?:\/\//i.test(clean)) {
    return clean;
  }
  if (clean.startsWith('/') || clean.startsWith('\\')) {
    return clean.replace(/\\/g, '/');
  }
  // Simple filename, prefix with /product-upload/
  return `/product-upload/${clean.replace(/\\/g, '/')}`;
};

function runTests() {
  console.log("Running unit tests for bulk image matching & fallbacks...");

  // Test 1: exact match
  const t1 = findZipEntry("images/Self care-Hair Oil -img 1.jpg");
  assert.ok(t1, "Should match exact case and slashes");
  console.log("Test 1 passed.");

  // Test 2: backward slash and casing match
  const t2 = findZipEntry("images/Self care-Hair Oil -img 2.jpg");
  assert.ok(t2, "Should match despite extension casing difference (.JPG vs .jpg) and backslashes");
  console.log("Test 2 passed.");

  // Test 3: without folder prefix
  const t3 = findZipEntry("Self care-Hair Oil -img 1.jpg");
  assert.ok(t3, "Should match even if subfolder prefix is missing in search filename");
  console.log("Test 3 passed.");

  // Test 4: without extension
  const t4 = findZipEntry("Self care-Hair Oil -img 3");
  assert.ok(t4, "Should match without extension");
  console.log("Test 4 passed.");

  // Test 5: missing file fallback
  const fallback1 = formatImagePathFallback("Self care-Hair Oil -img 5.jpg");
  assert.strictEqual(fallback1, "/product-upload/Self care-Hair Oil -img 5.jpg", "Fallback should prefix simple filename with /product-upload/");
  console.log("Test 5 passed.");

  // Test 6: absolute url fallback
  const fallback2 = formatImagePathFallback("https://example.com/images/prod.jpg");
  assert.strictEqual(fallback2, "https://example.com/images/prod.jpg", "Fallback should leave full HTTP URLs untouched");
  console.log("Test 6 passed.");

  // Test 7: absolute path fallback
  const fallback3 = formatImagePathFallback("/uploads/custom-image.png");
  assert.strictEqual(fallback3, "/uploads/custom-image.png", "Fallback should leave root-relative paths untouched");
  console.log("Test 7 passed.");

  console.log("\nALL TESTS PASSED SUCCESSFULLY!");
}

runTests();

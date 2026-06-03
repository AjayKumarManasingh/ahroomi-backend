const assert = require('assert');

const cleanPrice = (val) => {
  if (val === undefined || val === null) return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const cleaned = String(val).replace(/[^0-9.]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
};

function runSanitizationTests() {
  console.log("Running Price Sanitization Utility Tests...");

  const testCases = [
    { input: "₹1,250.00", expected: 1250.00 },
    { input: "₹ 15,450.75", expected: 15450.75 },
    { input: "100", expected: 100 },
    { input: 100, expected: 100 },
    { input: 120.5, expected: 120.5 },
    { input: "120.50", expected: 120.5 },
    { input: "", expected: 0 },
    { input: null, expected: 0 },
    { input: undefined, expected: 0 },
    { input: "NaN", expected: 0 },
    { input: NaN, expected: 0 },
    { input: "free", expected: 0 }
  ];

  let passed = 0;
  testCases.forEach((tc, idx) => {
    try {
      const result = cleanPrice(tc.input);
      assert.strictEqual(result, tc.expected, `Test case ${idx} failed: cleanPrice(${JSON.stringify(tc.input)}) returned ${result}, expected ${tc.expected}`);
      console.log(`✅ Passed: cleanPrice(${JSON.stringify(tc.input)}) -> ${result}`);
      passed++;
    } catch (err) {
      console.error(err.message);
    }
  });

  console.log(`\nTests completed: ${passed}/${testCases.length} passed.`);
  if (passed !== testCases.length) {
    process.exit(1);
  }
}

runSanitizationTests();

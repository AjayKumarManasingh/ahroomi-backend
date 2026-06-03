const { PincodeSql: Pincode } = require("../models/sql");
const redis = require("../utils/redis.util");
const XLSX = require("xlsx");
const fs = require("fs");

const ALL_PINCODES_CACHE = "pincodes:all";
const PINCODE_PREFIX = "pincode:check:";

const invalidatePincodeCache = async (code = null) => {
    const keys = [ALL_PINCODES_CACHE];
    if (code) keys.push(`${PINCODE_PREFIX}${code}`);
    await Promise.all(keys.map(key => redis.del(key)));
};

// Create a new Pincode
exports.create = async (req, res, next) => {
    try {
        const { code, city, state } = req.body;

        if (!code || !city || !state) {
            return res.status(400).json({ outcome: false, message: "Missing required fields: code, city, or state" });
        }

        // Check availability
        const existing = await Pincode.findOne({ where: { code: String(code).trim() } });
        if (existing) {
            return res.status(400).json({ outcome: false, message: "Pincode already exists" });
        }

        const newPincode = await Pincode.create({
            code: String(code).trim(),
            city: String(city).trim(),
            state: String(state).trim(),
            isActive: true
        });

        // Invalidate cache
        await invalidatePincodeCache();

        res.status(201).json({
            outcome: true,
            message: "Pincode added successfully",
            data: newPincode
        });

    } catch (error) {
        console.error("Manual Pincode Save Error:", error);
        next(error);
    }
};

// Bulk Upload Pincodes
exports.bulkUpload = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ outcome: false, message: "Please upload an Excel file" });
        }

        const workbook = XLSX.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

        if (data.length === 0) {
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            return res.status(400).json({ outcome: false, message: "Excel file is empty" });
        }

        let results = { success: 0, failed: 0, errors: [] };

        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            const normalizedRow = Object.keys(row).reduce((acc, key) => {
                acc[key.toLowerCase().trim().replace(/ /g, "")] = row[key];
                return acc;
            }, {});

            const code = String(normalizedRow.code || normalizedRow.pincode || "").trim();
            const city = String(normalizedRow.city || "").trim();
            const state = String(normalizedRow.state || "").trim();

            if (!code || !city || !state) {
                results.failed++;
                results.errors.push(`Row ${i + 2}: Missing required fields (Pincode, City, State)`);
                continue;
            }

            try {
                // Upsert pincode in SQL
                await Pincode.upsert({
                    code,
                    city,
                    state,
                    isActive: true
                });
                results.success++;
            } catch (err) {
                results.failed++;
                results.errors.push(`Row ${i + 2}: ${err.message}`);
            }
        }

        // Clean up
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

        // Invalidate cache
        await invalidatePincodeCache();

        res.status(200).json({
            outcome: true,
            message: `Processed ${data.length} rows. Success: ${results.success}, Failed: ${results.failed}`,
            data: results
        });

    } catch (error) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        next(error);
    }
};

// Check availability for a specific pincode
exports.checkAvailability = async (req, res, next) => {
    try {
        const { code } = req.params;
        const cacheKey = `${PINCODE_PREFIX}${code}`;

        // Try cache
        const cached = await redis.get(cacheKey);
        if (cached) return res.status(200).json({ outcome: true, data: cached });

        const pincode = await Pincode.findOne({ where: { code, isActive: true } });

        if (!pincode) {
            const result = { available: false, message: "Delivery not available for this pincode" };
            // Cache negative results for shorter time (e.g., 5 mins)
            await redis.set(cacheKey, result, 300);
            return res.status(200).json({
                outcome: true,
                data: result
            });
        }

        const result = {
            available: true,
            city: pincode.city,
            state: pincode.state,
            message: "Delivery available for this pincode"
        };

        // Cache success results for 1 day
        await redis.set(cacheKey, result, 86400);

        res.status(200).json({
            outcome: true,
            data: result
        });

    } catch (error) {
        next(error);
    }
};

// Get all pincodes (for admin list)
exports.findAll = async (req, res, next) => {
    try {
        const cached = await redis.get(ALL_PINCODES_CACHE);
        if (cached) return res.status(200).json({ outcome: true, data: cached });

        const pincodes = await Pincode.findAll({ order: [['created_on', 'DESC']] });
        await redis.set(ALL_PINCODES_CACHE, pincodes, 3600);
        
        res.status(200).json({
            outcome: true,
            data: pincodes
        });

    } catch (error) {
        next(error);
    }
};

// Update pincode
exports.update = async (req, res, next) => {
    try {
        const { id } = req.params;
        await Pincode.update(req.body, { where: { id } });
        const updatedPincode = await Pincode.findByPk(id);

        if (!updatedPincode) {
            return res.status(404).json({ outcome: false, message: "Pincode not found" });
        }

        // Invalidate cache
        await invalidatePincodeCache(updatedPincode.code);

        res.status(200).json({
            outcome: true,
            message: "Pincode updated successfully",
            data: updatedPincode
        });

    } catch (error) {
        next(error);
    }
};

// Delete pincode
exports.delete = async (req, res, next) => {
    try {
        const { id } = req.params;
        const pincode = await Pincode.findByPk(id);
        if (pincode) {
            await Pincode.destroy({ where: { id } });
            await invalidatePincodeCache(pincode.code);
        }
        res.status(200).json({
            outcome: true,
            message: "Pincode deleted successfully"
        });

    } catch (error) {
        next(error);
    }
};

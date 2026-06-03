const { HsnSql, CategorySql } = require("../models/sql");
const { Op } = require("sequelize");
const XLSX = require("xlsx");
const fs = require("fs");
const FrontendEncryptionService = require("../services/frontend-encryption.service");

// Add new HSN
exports.addHSN = async (req, res) => {
    try {
        console.log("=== HSN Add Request ===");
        console.log("Request body:", JSON.stringify(req.body, null, 2));

        let hsnData = {};

        // Handle encrypted or plain data
        if (req.body.encryptedData && req.body.iv) {
            console.log("Processing encrypted data...");
            try {
                const decryptedData = FrontendEncryptionService.decryptFromFrontend(
                    req.body.encryptedData,
                    req.body.iv
                );
                hsnData = JSON.parse(decryptedData);
                console.log("Decrypted HSN data:", JSON.stringify(hsnData, null, 2));
            } catch (decryptError) {
                console.error("Decryption error:", decryptError);
                return res.status(400).json({
                    data: null,
                    outcome: false,
                    message: "Failed to decrypt HSN data: " + decryptError.message
                });
            }
        } else if (req.body.data) {
            console.log("Processing plain data...");
            try {
                hsnData = JSON.parse(req.body.data);
                console.log("Parsed HSN data:", JSON.stringify(hsnData, null, 2));
            } catch (parseError) {
                console.error("JSON parse error:", parseError);
                return res.status(400).json({
                    data: null,
                    outcome: false,
                    message: "Invalid JSON data: " + parseError.message
                });
            }
        } else {
            console.log("Processing direct body data...");
            hsnData = { ...req.body };
            console.log("Direct HSN data:", JSON.stringify(hsnData, null, 2));
        }

        console.log("Validating category:", hsnData.category);
        // Validate category exists and is active
        const category = await CategorySql.findByPk(hsnData.category);
        if (!category) {
            console.error("Category not found:", hsnData.category);
            return res.status(404).json({
                data: null,
                outcome: false,
                message: "Category not found"
            });
        }

        console.log("Category found:", category.categoryName, "Status:", category.isActive);
        if (!category.isActive) {
            console.error("Category is not active.");
            return res.status(400).json({
                data: null,
                outcome: false,
                message: "The selected category is not active."
            });
        }

        console.log("Validating HSN uniqueness...");
        const existingHSN = await HsnSql.findOne({ where: { hsnCode: hsnData.hsnCode } });
        if (existingHSN) {
            return res.status(400).json({
                data: null,
                outcome: false,
                message: `HSN code '${hsnData.hsnCode}' already exists`
            });
        }

        console.log("Creating HSN document...");
        const savedHSN = await HsnSql.create({
            hsnCode: hsnData.hsnCode,
            categoryId: hsnData.category,
            gstPercentage: hsnData.gstPercentage,
            cgstPercentage: hsnData.cgstPercentage,
            sgstPercentage: hsnData.sgstPercentage,
            igstPercentage: hsnData.igstPercentage,
            isActive: hsnData.isActive !== undefined ? hsnData.isActive : true
        });

        // Fetch the created record with populated category
        const populatedHSN = await HsnSql.findByPk(savedHSN.id, {
            include: [{
                model: CategorySql,
                as: 'category',
                attributes: ['id', 'categoryName', 'slug', 'isActive']
            }]
        });

        res.status(201).json({
            data: populatedHSN,
            outcome: true,
            message: "HSN created successfully"
        });
    } catch (error) {
        console.error("=== ERROR in addHSN ===");
        console.error("Error type:", error.name);
        res.status(500).json({
            data: null,
            outcome: false,
            message: "Error creating HSN: " + error.message
        });
    }
};

// Get all HSN codes
exports.getAllHSN = async (req, res) => {
    try {
        const hsnCodes = await HsnSql.findAll({
            include: [{
                model: CategorySql,
                as: 'category',
                attributes: ['id', 'categoryName', 'slug', 'isActive']
            }],
            order: [['created_on', 'DESC']]
        });

        res.status(200).json({
            data: hsnCodes,
            outcome: true,
            message: "HSN codes fetched successfully"
        });
    } catch (error) {
        console.error("Error fetching HSN codes:", error);
        res.status(500).json({
            data: null,
            outcome: false,
            message: "Error fetching HSN codes: " + error.message
        });
    }
};

// Get only active HSN codes
exports.getActiveHSN = async (req, res) => {
    try {
        const hsnCodes = await HsnSql.findAll({
            where: { isActive: true },
            include: [{
                model: CategorySql,
                as: 'category',
                attributes: ['id', 'categoryName', 'slug', 'isActive']
            }],
            order: [['created_on', 'DESC']]
        });

        res.status(200).json({
            data: hsnCodes,
            outcome: true,
            message: "Active HSN codes fetched successfully"
        });
    } catch (error) {
        console.error("Error fetching active HSN codes:", error);
        res.status(500).json({
            data: null,
            outcome: false,
            message: "Error fetching active HSN codes: " + error.message
        });
    }
};

// Get HSN by ID
exports.getHSNById = async (req, res) => {
    try {
        const { id } = req.params;
        const hsn = await HsnSql.findByPk(id, {
            include: [{
                model: CategorySql,
                as: 'category',
                attributes: ['id', 'categoryName', 'slug', 'isActive']
            }]
        });

        if (!hsn) {
            return res.status(404).json({
                data: null,
                outcome: false,
                message: "HSN not found"
            });
        }

        res.status(200).json({
            data: hsn,
            outcome: true,
            message: "HSN fetched successfully"
        });
    } catch (error) {
        console.error("Error fetching HSN:", error);
        res.status(500).json({
            data: null,
            outcome: false,
            message: "Error fetching HSN: " + error.message
        });
    }
};

// Update HSN
exports.updateHSN = async (req, res) => {
    try {
        const { id } = req.params;
        let updateData = {};

        // Handle encrypted or plain data
        if (req.body.encryptedData && req.body.iv) {
            try {
                const decryptedData = FrontendEncryptionService.decryptFromFrontend(
                    req.body.encryptedData,
                    req.body.iv
                );
                updateData = JSON.parse(decryptedData);
            } catch (decryptError) {
                console.error("Decryption error:", decryptError);
                return res.status(400).json({
                    data: null,
                    outcome: false,
                    message: "Failed to decrypt HSN data: " + decryptError.message
                });
            }
        } else if (req.body.data) {
            try {
                updateData = JSON.parse(req.body.data);
            } catch (parseError) {
                console.error("JSON parse error:", parseError);
                return res.status(400).json({
                    data: null,
                    outcome: false,
                    message: "Invalid JSON data: " + parseError.message
                });
            }
        } else {
            updateData = { ...req.body };
        }

        // If category is being updated, validate it
        if (updateData.category) {
            const category = await CategorySql.findByPk(updateData.category);
            if (!category) {
                return res.status(404).json({
                    data: null,
                    outcome: false,
                    message: "Category not found"
                });
            }

            if (!category.isActive) {
                return res.status(400).json({
                    data: null,
                    outcome: false,
                    message: "The selected category is not active."
                });
            }
        }

        const hsn = await HsnSql.findByPk(id);
        if (!hsn) {
            return res.status(404).json({
                data: null,
                outcome: false,
                message: "HSN not found"
            });
        }

        await hsn.update({
            hsnCode: updateData.hsnCode !== undefined ? updateData.hsnCode : hsn.hsnCode,
            categoryId: updateData.category !== undefined ? updateData.category : hsn.categoryId,
            gstPercentage: updateData.gstPercentage !== undefined ? updateData.gstPercentage : hsn.gstPercentage,
            cgstPercentage: updateData.cgstPercentage !== undefined ? updateData.cgstPercentage : hsn.cgstPercentage,
            sgstPercentage: updateData.sgstPercentage !== undefined ? updateData.sgstPercentage : hsn.sgstPercentage,
            igstPercentage: updateData.igstPercentage !== undefined ? updateData.igstPercentage : hsn.igstPercentage,
            isActive: updateData.isActive !== undefined ? updateData.isActive : hsn.isActive
        });

        // Retrieve populated record
        const populatedHSN = await HsnSql.findByPk(id, {
            include: [{
                model: CategorySql,
                as: 'category',
                attributes: ['id', 'categoryName', 'slug', 'isActive']
            }]
        });

        res.status(200).json({
            data: populatedHSN,
            outcome: true,
            message: "HSN updated successfully"
        });
    } catch (error) {
        console.error("Error updating HSN:", error);
        res.status(500).json({
            data: null,
            outcome: false,
            message: "Error updating HSN: " + error.message
        });
    }
};

// Delete HSN
exports.deleteHSN = async (req, res) => {
    try {
        const { id } = req.params;

        const hsn = await HsnSql.findByPk(id);
        if (!hsn) {
            return res.status(404).json({
                data: null,
                outcome: false,
                message: "HSN not found"
            });
        }

        await hsn.destroy();

        res.status(200).json({
            data: null,
            outcome: true,
            message: "HSN deleted successfully"
        });
    } catch (error) {
        console.error("Error deleting HSN:", error);
        res.status(500).json({
            data: null,
            outcome: false,
            message: "Error deleting HSN: " + error.message
        });
    }
};

exports.bulkUploadHSN = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                data: null,
                outcome: false,
                message: "No file uploaded"
            });
        }

        const workbook = XLSX.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(sheet);

        if (data.length === 0) {
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            return res.status(400).json({
                data: null,
                outcome: false,
                message: "Excel file is empty"
            });
        }

        const results = {
            success: 0,
            errors: []
        };

        for (let i = 0; i < data.length; i++) {
            const item = data[i];
            try {
                // Flexible header matching
                const hsnCodeRaw = item.hsnCode || item['hsn code'] || item['HSN Code'] || item.HSN || item.hsn;
                const categoryNameRaw = item.categoryName || item['category name'] || item['Category Name'] || item.CATEGORY || item.category;
                const gstRaw = item.gstPercentage || item.gst || item['GST %'] || item['gst %'] || item['GST%'];

                if (!hsnCodeRaw || !categoryNameRaw || gstRaw === undefined) {
                    results.errors.push(`Row ${i + 2}: hsnCode, categoryName, and gstPercentage are required`);
                    continue;
                }

                // Find category by name
                const category = await CategorySql.findOne({
                    where: {
                        categoryName: { [Op.iLike]: categoryNameRaw.trim() }
                    }
                });

                if (!category) {
                    results.errors.push(`Row ${i + 2}: Category '${categoryNameRaw}' not found`);
                    continue;
                }

                const hsnCodeStr = String(hsnCodeRaw).trim();
                const gst = parseFloat(gstRaw);
                const half = gst / 2;

                const hsnObj = {
                    hsnCode: hsnCodeStr,
                    categoryId: category.id,
                    gstPercentage: gst,
                    cgstPercentage: half,
                    sgstPercentage: half,
                    igstPercentage: gst,
                    isActive: true
                };

                const existing = await HsnSql.findOne({ where: { hsnCode: hsnCodeStr } });
                if (existing) {
                    await existing.update(hsnObj);
                } else {
                    await HsnSql.create(hsnObj);
                }
                results.success++;
            } catch (err) {
                results.errors.push(`Row ${i + 2}: ${err.message}`);
            }
        }

        // Clean up
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

        res.status(200).json({
            data: results,
            outcome: true,
            message: `Processed ${data.length} rows. Success: ${results.success}, Errors: ${results.errors.length}`
        });

    } catch (error) {
        console.error("Bulk upload HSN error:", error);
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(500).json({
            data: null,
            outcome: false,
            message: "Error processing bulk upload: " + error.message
        });
    }
};



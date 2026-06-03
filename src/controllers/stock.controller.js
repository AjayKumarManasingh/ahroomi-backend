const {
    StockSql: Stock,
    StockAlertSql: StockAlert,
    StockAuditLogSql: StockAuditLog,
    ProductSql: Product,
    ProductVariantSql,
    CategorySql,
    ProductImageSql,
    UserSql
} = require('../models/sql');
const XLSX = require('xlsx');
const fs = require('fs');
const nodemailer = require('nodemailer');
const { Op } = require('sequelize');

// ==========================================
// HELPER: Resolve ProductId from SKU + Size
// ==========================================
const resolveProductId = async (sku, size) => {
    try {
        console.log(`[Stock] Resolving SKU: "${sku}", Size: "${size}"`);

        // Find product by main SKU (e.g., "PROD")
        const product = await Product.findOne({ where: { sku: sku.toUpperCase() } });

        console.log(`[Stock] Product found:`, product ? `Yes (${product.productName})` : 'No');

        if (!product) {
            // Show available SKUs to help user
            const allProducts = await Product.findAll({
                attributes: ['sku', 'productName'],
                limit: 5
            });
            console.log(`[Stock] Available SKUs in DB:`, allProducts.map(p => p.sku));

            return {
                success: false,
                message: `Product with SKU "${sku}" not found. Available SKUs: ${allProducts.map(p => p.sku).join(', ')}`
            };
        }

        // Verify that the size exists in ProductVariantSql table for this product
        const variantRecord = await ProductVariantSql.findOne({
            where: {
                product_id: product.id,
                size: size.trim()
            }
        });

        console.log(`[Stock] Variant record found for size "${size}":`, variantRecord ? 'Yes' : 'No');

        if (!variantRecord) {
            // Show available sizes for this product
            const availableVariants = await ProductVariantSql.findAll({
                where: { product_id: product.id },
                attributes: ['size']
            });
            console.log(`[Stock] Available sizes for SKU "${sku}":`, availableVariants.map(p => p.size));

            return {
                success: false,
                message: `Size "${size}" not found for product SKU "${sku}". Available sizes: ${availableVariants.map(p => p.size).join(', ')}`
            };
        }

        console.log(`[Stock] Resolution successful - ProductId: ${product.id}`);

        return {
            success: true,
            productId: product.id,
            productName: product.productName
        };
    } catch (error) {
        return { success: false, message: error.message };
    }
};

// ==========================================
// HELPER: Create Audit Log
// ==========================================
const createAuditLog = async (data) => {
    try {
        await StockAuditLog.create(data);
    } catch (error) {
        console.error('Failed to create audit log:', error);
    }
};

// ==========================================
// HELPER: Check and Send Low Stock Alert
// ==========================================
const checkAndSendLowStockAlert = async (stock, productName) => {
    try {
        // Calculate current status
        let currentStatus;
        if (stock.availableStock <= 0) {
            currentStatus = 'OUT_OF_STOCK';
        } else if (stock.availableStock <= stock.lowStockThreshold) {
            currentStatus = 'LOW_STOCK';
        } else {
            currentStatus = 'IN_STOCK';
        }

        console.log(`[Alert Check] SKU: ${stock.sku}, Status: ${currentStatus}, Stock: ${stock.availableStock}, Threshold: ${stock.lowStockThreshold}`);

        // Send alert if status is LOW_STOCK or OUT_OF_STOCK
        if (currentStatus === 'LOW_STOCK' || currentStatus === 'OUT_OF_STOCK') {
            // Check if alert already exists for this product in last 24 hours
            const existingAlert = await StockAlert.findOne({
                where: {
                    productId: stock.productId,
                    sku: stock.sku,
                    size: stock.size,
                    alertType: currentStatus,
                    created_on: { [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000) }
                }
            });

            console.log(`[Alert Check] Existing alert found:`, existingAlert ? 'Yes' : 'No');

            if (!existingAlert) {
                // Get all SUPER_ADMIN users
                const superAdmins = await UserSql.findAll({ where: { role: 'SUPER_ADMIN' } });

                console.log(`[Alert Check] SUPER_ADMIN users found:`, superAdmins.length);

                if (superAdmins.length === 0) {
                    console.error('[Alert Check] No SUPER_ADMIN users found in database!');
                    return;
                }

                // Create alert record
                const alert = await StockAlert.create({
                    productId: stock.productId,
                    sku: stock.sku,
                    size: stock.size,
                    currentStock: stock.availableStock,
                    threshold: stock.lowStockThreshold,
                    alertType: currentStatus,
                    notifiedTo: superAdmins.map(admin => admin.id)
                });

                console.log(`[Alert Check] Alert created:`, alert.id);

                // Send email notification
                await sendLowStockEmail(stock, productName, superAdmins, currentStatus);
            }
        }
    } catch (error) {
        console.error('Failed to send low stock alert:', error);
    }
};

// ==========================================
// HELPER: Send Low Stock Email
// ==========================================
const sendLowStockEmail = async (stock, productName, superAdmins, alertType) => {
    try {
        console.log('[Email] Nodemailer type:', typeof nodemailer);
        console.log('[Email] Nodemailer keys:', Object.keys(nodemailer));

        // Handle potential ES Module default export issue
        const createTransporter = nodemailer.createTransporter || (nodemailer.default && nodemailer.default.createTransporter) || nodemailer.createTransport;

        if (typeof createTransporter !== 'function') {
            throw new Error(`nodemailer.createTransport is not a function. Got: ${typeof createTransporter}`);
        }

        // Configure email transporter (use your SMTP settings)
        const transporter = createTransporter({
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: process.env.SMTP_PORT || 587,
            secure: false,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });

        const emailSubject = alertType === 'OUT_OF_STOCK'
            ? `🚨 OUT OF STOCK ALERT: ${productName}`
            : `⚠️ LOW STOCK ALERT: ${productName}`;

        const emailBody = `
            <h2>${alertType === 'OUT_OF_STOCK' ? 'OUT OF STOCK ALERT' : 'LOW STOCK ALERT'}</h2>
            <p>The following product has ${alertType === 'OUT_OF_STOCK' ? 'run out of stock' : 'reached low stock level'}:</p>
            
            <table style="border-collapse: collapse; width: 100%; max-width: 600px;">
                <tr style="background-color: #f2f2f2;">
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Product Name</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${productName}</td>
                </tr>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>SKU</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${stock.sku}</td>
                </tr>
                <tr style="background-color: #f2f2f2;">
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Size</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${stock.size}</td>
                </tr>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Current Stock</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd; color: ${stock.availableStock === 0 ? 'red' : 'orange'}; font-weight: bold;">${stock.availableStock}</td>
                </tr>
                <tr style="background-color: #f2f2f2;">
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Low Stock Threshold</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${stock.lowStockThreshold}</td>
                </tr>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Reserved Stock</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${stock.reservedStock}</td>
                </tr>
            </table>
            
            <p style="margin-top: 20px;">
                <strong>Action Required:</strong> Please restock this product immediately to avoid order fulfillment issues.
            </p>
            
            <p style="color: #666; font-size: 12px; margin-top: 30px;">
                This is an automated alert from the Stock Management System.
            </p>
        `;

        // Send email to all SUPER_ADMINs
        for (const admin of superAdmins) {
            if (admin.email) {
                await transporter.sendMail({
                    from: process.env.SMTP_FROM || 'noreply@yourstore.com',
                    to: admin.email,
                    subject: emailSubject,
                    html: emailBody
                }).catch(err => console.error('Error sending low stock email to', admin.email, err));
            }
        }

        console.log(`Low stock email sent for SKU: ${stock.sku}`);
    } catch (error) {
        console.error('Failed to send email:', error);
    }
};

// Helper to format stock responses matching legacy MongoDB schema
const formatStock = (stock) => {
    if (!stock) return null;
    const s = stock.toJSON ? stock.toJSON() : stock;
    
    // Map product
    let formattedProduct = null;
    if (s.product) {
        formattedProduct = {
            _id: s.product.id,
            productName: s.product.productName,
            sku: s.product.sku,
            category: s.product.category ? {
                _id: s.product.category.id,
                categoryName: s.product.category.categoryName
            } : null,
            images: s.product.images || []
        };
    }

    // Map user
    let formattedUser = null;
    if (s.lastUpdatedByUser) {
        formattedUser = {
            _id: s.lastUpdatedByUser.id,
            name: s.lastUpdatedByUser.name,
            email: s.lastUpdatedByUser.email
        };
    }

    return {
        _id: s.id,
        productId: formattedProduct || s.productId,
        sku: s.sku,
        size: s.size,
        availableStock: s.availableStock,
        reservedStock: s.reservedStock,
        lowStockThreshold: s.lowStockThreshold,
        stockStatus: s.stockStatus,
        lastUpdatedBy: formattedUser || s.lastUpdatedBy,
        createdAt: s.createdAt || s.created_on,
        updatedAt: s.updatedAt || s.updated_on,
        lastUpdatedAt: s.updatedAt || s.updated_on
    };
};

// ==========================================
// 1️⃣ ADD / UPDATE STOCK
// ==========================================
exports.addOrUpdateStock = async (req, res) => {
    try {
        const FrontendEncryptionService = require('../services/frontend-encryption.service');
        let stockData = {};

        // Handle encrypted data from frontend
        if (req.body.encryptedData && req.body.iv) {
            try {
                const decryptedData = FrontendEncryptionService.decryptFromFrontend(
                    req.body.encryptedData,
                    req.body.iv
                );
                stockData = JSON.parse(decryptedData);
            } catch (decryptError) {
                console.error('Decryption error:', decryptError);
                return res.status(400).json({
                    outcome: false,
                    message: 'Failed to decrypt stock data: ' + decryptError.message
                });
            }
        } else if (req.body.data) {
            try {
                stockData = JSON.parse(req.body.data);
            } catch (parseError) {
                console.error('JSON parse error:', parseError);
                return res.status(400).json({
                    outcome: false,
                    message: 'Invalid JSON data: ' + parseError.message
                });
            }
        } else {
            stockData = { ...req.body };
        }

        const { sku, size, availableStock, reservedStock, lowStockThreshold } = stockData;
        const userId = req.user.id;

        // Validation
        if (!sku || !size || availableStock === undefined || !lowStockThreshold) {
            return res.status(400).json({
                outcome: false,
                message: 'SKU, size, availableStock, and lowStockThreshold are required'
            });
        }

        if (availableStock < 0 || (reservedStock && reservedStock < 0) || lowStockThreshold < 0) {
            return res.status(400).json({
                outcome: false,
                message: 'Stock values cannot be negative'
            });
        }

        // Resolve productId from SKU + size
        const resolution = await resolveProductId(sku, size);
        if (!resolution.success) {
            return res.status(404).json({
                outcome: false,
                message: resolution.message
            });
        }

        const { productId, productName } = resolution;

        // Check if stock record exists
        let stock = await Stock.findOne({
            where: {
                sku: sku.toUpperCase(),
                size: size.trim()
            }
        });

        if (stock) {
            // UPDATE existing stock
            const previousStock = stock.availableStock;

            stock.availableStock = availableStock;
            stock.reservedStock = reservedStock || 0;
            stock.lowStockThreshold = lowStockThreshold;
            stock.lastUpdatedBy = userId;

            // Calculate stock status manually
            if (availableStock <= 0) {
                stock.stockStatus = 'OUT_OF_STOCK';
            } else if (availableStock <= lowStockThreshold) {
                stock.stockStatus = 'LOW_STOCK';
            } else {
                stock.stockStatus = 'IN_STOCK';
            }

            await stock.save();

            // Create audit log
            await createAuditLog({
                productId,
                sku: sku.toUpperCase(),
                size: size.trim(),
                action: 'UPDATE',
                previousStock,
                newStock: availableStock,
                changeAmount: availableStock - previousStock,
                reason: 'Manual stock update',
                performedBy: userId
            });

            // Check and send low stock alert
            await checkAndSendLowStockAlert(stock, productName);

            const populatedStock = await Stock.findByPk(stock.id, {
                include: [
                    {
                        model: Product,
                        as: 'product',
                        include: [
                            { model: CategorySql, as: 'category' },
                            { model: ProductImageSql, as: 'images' }
                        ]
                    },
                    { model: UserSql, as: 'lastUpdatedByUser' }
                ]
            });

            return res.status(200).json({
                outcome: true,
                message: 'Stock updated successfully',
                data: formatStock(populatedStock)
            });
        } else {
            // CREATE new stock record
            // Calculate stock status
            let stockStatus;
            if (availableStock <= 0) {
                stockStatus = 'OUT_OF_STOCK';
            } else if (availableStock <= lowStockThreshold) {
                stockStatus = 'LOW_STOCK';
            } else {
                stockStatus = 'IN_STOCK';
            }

            stock = await Stock.create({
                productId,
                sku: sku.toUpperCase(),
                size: size.trim(),
                availableStock,
                reservedStock: reservedStock || 0,
                lowStockThreshold,
                stockStatus,
                lastUpdatedBy: userId
            });

            // Create audit log
            await createAuditLog({
                productId,
                sku: sku.toUpperCase(),
                size: size.trim(),
                action: 'ADD',
                previousStock: 0,
                newStock: availableStock,
                changeAmount: availableStock,
                reason: 'Initial stock creation',
                performedBy: userId
            });

            // Check and send low stock alert
            await checkAndSendLowStockAlert(stock, productName);

            const populatedStock = await Stock.findByPk(stock.id, {
                include: [
                    {
                        model: Product,
                        as: 'product',
                        include: [
                            { model: CategorySql, as: 'category' },
                            { model: ProductImageSql, as: 'images' }
                        ]
                    },
                    { model: UserSql, as: 'lastUpdatedByUser' }
                ]
            });

            return res.status(201).json({
                outcome: true,
                message: 'Stock created successfully',
                data: formatStock(populatedStock)
            });
        }
    } catch (error) {
        console.error('Add/Update Stock Error:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Failed to add/update stock',
            error: error.message
        });
    }
};

// ==========================================
// 2️⃣ BULK STOCK UPLOAD (EXCEL)
// ==========================================
exports.bulkUploadStock = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                outcome: false,
                message: 'No file uploaded'
            });
        }

        const userId = req.user.id;
        const filePath = req.file.path;

        // Read Excel file
        const workbook = XLSX.readFile(filePath);
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        // Delete uploaded file after reading
        fs.unlinkSync(filePath);

        if (!jsonData || jsonData.length === 0) {
            return res.status(400).json({
                outcome: false,
                message: 'Excel file is empty'
            });
        }

        const results = {
            totalRows: jsonData.length,
            successCount: 0,
            failedCount: 0,
            errors: []
        };

        // Process each row
        for (let i = 0; i < jsonData.length; i++) {
            const row = jsonData[i];
            const rowNumber = i + 2; // Excel row number (header is row 1)

            try {
                // Normalize keys
                const normalizeKey = (key) => key.trim().toLowerCase();
                const normalizedRow = {};
                Object.keys(row).forEach(key => {
                    normalizedRow[normalizeKey(key)] = row[key];
                });

                // Extract data
                const sku = normalizedRow['sku']?.toString().trim();
                const size = normalizedRow['size']?.toString().trim();
                const availableStock = parseInt(normalizedRow['availablestock'] || normalizedRow['available stock']);
                const reservedStock = parseInt(normalizedRow['reservedstock'] || normalizedRow['reserved stock'] || 0);
                const lowStockThreshold = parseInt(normalizedRow['lowstockthreshold'] || normalizedRow['low stock threshold']);

                // Validate required fields
                if (!sku || !size || isNaN(availableStock) || isNaN(lowStockThreshold)) {
                    results.failedCount++;
                    results.errors.push({
                        rowNumber,
                        sku: sku || 'N/A',
                        message: 'Missing required fields (SKU, size, availableStock, lowStockThreshold)'
                    });
                    continue;
                }

                // Validate stock values
                if (availableStock < 0 || reservedStock < 0 || lowStockThreshold < 0) {
                    results.failedCount++;
                    results.errors.push({
                        rowNumber,
                        sku,
                        message: 'Stock values cannot be negative'
                    });
                    continue;
                }

                // Resolve productId
                const resolution = await resolveProductId(sku, size);
                if (!resolution.success) {
                    results.failedCount++;
                    results.errors.push({
                        rowNumber,
                        sku,
                        message: resolution.message
                    });
                    continue;
                }

                const { productId, productName } = resolution;

                // Check if stock exists
                let stock = await Stock.findOne({
                    where: {
                        sku: sku.toUpperCase(),
                        size: size.trim()
                    }
                });

                if (stock) {
                    // Update existing stock
                    const previousStock = stock.availableStock;

                    stock.availableStock = availableStock;
                    stock.reservedStock = reservedStock;
                    stock.lowStockThreshold = lowStockThreshold;
                    stock.lastUpdatedBy = userId;

                    // Calculate stock status manually
                    if (availableStock <= 0) {
                        stock.stockStatus = 'OUT_OF_STOCK';
                    } else if (availableStock <= lowStockThreshold) {
                        stock.stockStatus = 'LOW_STOCK';
                    } else {
                        stock.stockStatus = 'IN_STOCK';
                    }

                    await stock.save();

                    // Create audit log
                    await createAuditLog({
                        productId,
                        sku: sku.toUpperCase(),
                        size: size.trim(),
                        action: 'BULK_UPLOAD',
                        previousStock,
                        newStock: availableStock,
                        changeAmount: availableStock - previousStock,
                        reason: 'Bulk upload update',
                        performedBy: userId
                    });

                    // Check and send low stock alert
                    await checkAndSendLowStockAlert(stock, productName);
                } else {
                    // Create new stock
                    let stockStatus;
                    if (availableStock <= 0) {
                        stockStatus = 'OUT_OF_STOCK';
                    } else if (availableStock <= lowStockThreshold) {
                        stockStatus = 'LOW_STOCK';
                    } else {
                        stockStatus = 'IN_STOCK';
                    }

                    stock = await Stock.create({
                        productId,
                        sku: sku.toUpperCase(),
                        size: size.trim(),
                        availableStock,
                        reservedStock,
                        lowStockThreshold,
                        stockStatus,
                        lastUpdatedBy: userId
                    });

                    // Create audit log
                    await createAuditLog({
                        productId,
                        sku: sku.toUpperCase(),
                        size: size.trim(),
                        action: 'BULK_UPLOAD',
                        previousStock: 0,
                        newStock: availableStock,
                        changeAmount: availableStock,
                        reason: 'Bulk upload creation',
                        performedBy: userId
                    });

                    // Check and send low stock alert
                    await checkAndSendLowStockAlert(stock, productName);
                }

                results.successCount++;
            } catch (error) {
                results.failedCount++;
                results.errors.push({
                    rowNumber,
                    sku: row.sku || 'N/A',
                    message: error.message
                });
            }
        }

        return res.status(200).json({
            outcome: true,
            message: 'Bulk upload completed',
            data: results
        });
    } catch (error) {
        console.error('Bulk Upload Error:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Failed to process bulk upload',
            error: error.message
        });
    }
};

// ==========================================
// 3️⃣ GET STOCK LIST
// ==========================================
exports.getStockList = async (req, res) => {
    try {
        const { sku, productName, category, stockStatus, page = 1, limit = 50 } = req.query;

        // Build filter
        const filter = {};
        if (sku) {
            filter.sku = { [Op.iLike]: `%${sku}%` };
        }
        if (stockStatus) {
            filter.stockStatus = stockStatus;
        }

        const productFilter = {};
        if (productName) {
            productFilter.productName = { [Op.iLike]: `%${productName}%` };
        }

        const categoryFilter = {};
        if (category) {
            categoryFilter.categoryName = { [Op.iLike]: `%${category}%` };
        }

        // Get stocks with pagination
        const { count: total, rows: stocks } = await Stock.findAndCountAll({
            where: filter,
            include: [
                {
                    model: Product,
                    as: 'product',
                    where: Object.keys(productFilter).length > 0 ? productFilter : undefined,
                    required: Object.keys(productFilter).length > 0 || Object.keys(categoryFilter).length > 0,
                    attributes: ['productName', 'sku'],
                    include: [
                        {
                            model: CategorySql,
                            as: 'category',
                            where: Object.keys(categoryFilter).length > 0 ? categoryFilter : undefined,
                            required: Object.keys(categoryFilter).length > 0,
                            attributes: ['categoryName']
                        },
                        {
                            model: ProductImageSql,
                            as: 'images',
                            attributes: ['imageUrl', 'isPrimary']
                        }
                    ]
                },
                {
                    model: UserSql,
                    as: 'lastUpdatedByUser',
                    attributes: ['name', 'email']
                }
            ],
            order: [['updated_on', 'DESC']],
            limit: parseInt(limit),
            offset: (parseInt(page) - 1) * parseInt(limit)
        });

        const formattedStocks = stocks.map(stock => formatStock(stock));

        return res.status(200).json({
            outcome: true,
            data: formattedStocks,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                pages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        console.error('Get Stock List Error:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Failed to fetch stock list',
            error: error.message
        });
    }
};

// ==========================================
// 4️⃣ GET STOCK BY SKU + SIZE
// ==========================================
exports.getStockBySku = async (req, res) => {
    try {
        const { sku, size } = req.params;

        const stock = await Stock.findOne({
            where: {
                sku: sku.toUpperCase(),
                size: size.trim()
            },
            include: [
                {
                    model: Product,
                    as: 'product',
                    attributes: ['productName', 'sku'],
                    include: [
                        {
                            model: CategorySql,
                            as: 'category',
                            attributes: ['categoryName']
                        },
                        {
                            model: ProductImageSql,
                            as: 'images',
                            attributes: ['imageUrl', 'isPrimary']
                        }
                    ]
                },
                {
                    model: UserSql,
                    as: 'lastUpdatedByUser',
                    attributes: ['name', 'email']
                }
            ]
        });

        if (!stock) {
            return res.status(404).json({
                outcome: false,
                message: 'Stock not found'
            });
        }

        return res.status(200).json({
            outcome: true,
            data: formatStock(stock)
        });
    } catch (error) {
        console.error('Get Stock Error:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Failed to fetch stock',
            error: error.message
        });
    }
};

// ==========================================
// 5️⃣ GET LOW STOCK ALERTS
// ==========================================
exports.getLowStockAlerts = async (req, res) => {
    try {
        const { status, alertType, page = 1, limit = 50 } = req.query;

        const filter = {};
        if (status) filter.status = status;
        if (alertType) filter.alertType = alertType;

        const { count: total, rows: alerts } = await StockAlert.findAndCountAll({
            where: filter,
            include: [
                {
                    model: Product,
                    as: 'product',
                    attributes: ['productName', 'sku'],
                    include: [
                        {
                            model: CategorySql,
                            as: 'category',
                            attributes: ['categoryName']
                        },
                        {
                            model: ProductImageSql,
                            as: 'images',
                            attributes: ['imageUrl', 'isPrimary']
                        }
                    ]
                }
            ],
            order: [['created_on', 'DESC']],
            limit: parseInt(limit),
            offset: (parseInt(page) - 1) * parseInt(limit)
        });

        const formattedAlerts = [];
        for (const alert of alerts) {
            const a = alert.toJSON();
            let notifiedUsers = [];
            if (a.notifiedTo && a.notifiedTo.length > 0) {
                notifiedUsers = await UserSql.findAll({
                    where: { id: a.notifiedTo },
                    attributes: ['id', 'name', 'email']
                });
                notifiedUsers = notifiedUsers.map(u => ({
                    _id: u.id,
                    name: u.name,
                    email: u.email
                }));
            }

            formattedAlerts.push({
                _id: a.id,
                productId: a.product ? {
                    _id: a.product.id,
                    productName: a.product.productName,
                    sku: a.product.sku,
                    category: a.product.category ? {
                        _id: a.product.category.id,
                        categoryName: a.product.category.categoryName
                    } : null,
                    images: a.product.images || []
                } : a.productId,
                sku: a.sku,
                size: a.size,
                currentStock: a.currentStock,
                threshold: a.threshold,
                alertType: a.alertType,
                notifiedTo: notifiedUsers,
                status: a.status,
                createdAt: a.createdAt || a.created_on,
                updatedAt: a.updatedAt || a.updated_on
            });
        }

        return res.status(200).json({
            outcome: true,
            data: formattedAlerts,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                pages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        console.error('Get Alerts Error:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Failed to fetch alerts',
            error: error.message
        });
    }
};

// ==========================================
// 6️⃣ ACKNOWLEDGE ALERT
// ==========================================
exports.acknowledgeAlert = async (req, res) => {
    try {
        const { alertId } = req.params;

        const alert = await StockAlert.findByPk(alertId);

        if (!alert) {
            return res.status(404).json({
                outcome: false,
                message: 'Alert not found'
            });
        }

        alert.status = 'ACKNOWLEDGED';
        await alert.save();

        return res.status(200).json({
            outcome: true,
            message: 'Alert acknowledged',
            data: {
                _id: alert.id,
                productId: alert.productId,
                sku: alert.sku,
                size: alert.size,
                currentStock: alert.currentStock,
                threshold: alert.threshold,
                alertType: alert.alertType,
                status: alert.status,
                createdAt: alert.createdAt || alert.created_on,
                updatedAt: alert.updatedAt || alert.updated_on
            }
        });
    } catch (error) {
        console.error('Acknowledge Alert Error:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Failed to acknowledge alert',
            error: error.message
        });
    }
};

// ==========================================
// 7️⃣ GET STOCK AUDIT LOGS
// ==========================================
exports.getStockAuditLogs = async (req, res) => {
    try {
        const { sku, productId, action, page = 1, limit = 50 } = req.query;

        const filter = {};
        if (sku) filter.sku = sku.toUpperCase();
        if (productId) filter.productId = productId;
        if (action) filter.action = action;

        const { count: total, rows: logs } = await StockAuditLog.findAndCountAll({
            where: filter,
            include: [
                {
                    model: Product,
                    as: 'product',
                    attributes: ['productName']
                },
                {
                    model: UserSql,
                    as: 'performer',
                    attributes: ['name', 'email']
                }
            ],
            order: [['created_on', 'DESC']],
            limit: parseInt(limit),
            offset: (parseInt(page) - 1) * parseInt(limit)
        });

        const formattedLogs = logs.map(log => {
            const l = log.toJSON();
            return {
                _id: l.id,
                productId: l.product ? {
                    _id: l.productId,
                    productName: l.product.productName
                } : l.productId,
                sku: l.sku,
                size: l.size,
                action: l.action,
                previousStock: l.previousStock,
                newStock: l.newStock,
                changeAmount: l.changeAmount,
                reason: l.reason,
                performedBy: l.performer ? {
                    _id: l.performedBy,
                    name: l.performer.name,
                    email: l.performer.email
                } : l.performedBy,
                orderId: l.orderId,
                createdAt: l.createdAt || l.created_on,
                updatedAt: l.updatedAt || l.updated_on
            };
        });

        return res.status(200).json({
            outcome: true,
            data: formattedLogs,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                pages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        console.error('Get Audit Logs Error:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Failed to fetch audit logs',
            error: error.message
        });
    }
};

// ==========================================
// 8️⃣ DOWNLOAD STOCK TEMPLATE
// ==========================================
exports.downloadStockTemplate = async (req, res) => {
    try {
        // Fetch actual products with their sizes from database
        const products = await Product.findAll({
            where: { status: 'APPROVED' },
            attributes: ['id', 'sku', 'productName'],
            limit: 10
        });

        const sampleData = [];

        // For each product, get available sizes from ProductVariant table
        for (const product of products) {
            const variants = await ProductVariantSql.findAll({
                where: {
                    product_id: product.id,
                    isActive: true
                },
                attributes: ['size'],
                limit: 3
            });

            // Add a row for each size variant
            for (const variant of variants) {
                if (variant.size) {
                    sampleData.push({
                        sku: product.sku,
                        size: variant.size,
                        availableStock: 0,
                        reservedStock: 0,
                        lowStockThreshold: 10
                    });
                }
            }
        }

        // If no products found, use fallback sample data
        if (sampleData.length === 0) {
            sampleData.push(
                {
                    sku: 'PROD',
                    size: '100g',
                    availableStock: 100,
                    reservedStock: 0,
                    lowStockThreshold: 10
                },
                {
                    sku: 'PROD',
                    size: '250ml',
                    availableStock: 50,
                    reservedStock: 5,
                    lowStockThreshold: 15
                }
            );
        }

        // Create workbook
        const worksheet = XLSX.utils.json_to_sheet(sampleData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Stock Template');

        // Generate buffer
        const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

        res.setHeader('Content-Disposition', 'attachment; filename=stock_upload_template.xlsx');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buffer);
    } catch (error) {
        console.error('Download Template Error:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Failed to download template',
            error: error.message
        });
    }
};

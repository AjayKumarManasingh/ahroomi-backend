const {
  ProductSql: Product,
  ProductVariantSql,
  ProductImageSql,
  CategorySql,
  HsnSql,
  NotificationSql,
  StockSql,
  UserSql
} = require("../models/sql");
const redis = require("../utils/redis.util");
const { Op } = require("sequelize");
const XLSX = require('xlsx');
const fs = require("fs");
const path = require("path");
const FrontendEncryptionService = require("../services/frontend-encryption.service");

const cleanPrice = (val) => {
  if (val === undefined || val === null) return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const cleaned = String(val).replace(/[^0-9.]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
};

const PRODUCT_CACHE_PREFIX = "product:";
const ALL_PRODUCTS_CACHE = "products:all";
const ACTIVE_PRODUCTS_CACHE = "products:active";
const FEATURED_PRODUCTS_CACHE = "products:featured";


const invalidateProductCache = async (productId = null) => {
  try {
    const keys = [ALL_PRODUCTS_CACHE, ACTIVE_PRODUCTS_CACHE, FEATURED_PRODUCTS_CACHE];
    if (productId) {
      keys.push(`${PRODUCT_CACHE_PREFIX}${productId}`);
      
      const product = await Product.findByPk(productId, { attributes: ['productSlug'] });
      if (product && product.productSlug) {
        keys.push(`product_slug:${product.productSlug}`);
      }
    }
    
    // Find all paginated and searched keys starting with 'products_'
    const patternKeys = await redis.client.keys('products_*');
    const allKeys = [...keys, ...patternKeys];
    
    if (allKeys.length > 0) {
      await redis.client.del(allKeys);
    }
  } catch (err) {
    console.error('Redis Invalidation Error:', err);
  }
};

// Helper to format product responses matching legacy MongoDB schema
const formatProduct = (product, stocks = []) => {
  if (!product) return null;
  const p = product.toJSON ? product.toJSON() : product;

  // Map category
  let categoryObj = null;
  if (p.category) {
    categoryObj = {
      _id: p.category.id,
      categoryName: p.category.categoryName,
      slug: p.category.slug,
      isActive: p.category.isActive
    };
  }

  // Map HSN code
  let hsnObj = null;
  if (p.hsnCode) {
    hsnObj = {
      _id: p.hsnCode.id,
      hsnCode: p.hsnCode.hsnCode,
      gstPercentage: p.hsnCode.gstPercentage
    };
  }

  // Map images
  const images = (p.images || []).map(img => ({
    _id: img.id,
    thumbnail: img.thumbnail,
    longImage: img.longImage,
    alt: img.alt || '',
    title: img.title || ''
  }));

  // Map variants
  const variants = (p.variants || []).map(v => {
    const variantSku = v.sku || `${p.sku}-${v.size}`;
    const stockInfo = stocks.find(s => s.sku === variantSku || (Number(s.productId) === Number(p.id) && s.size === v.size));
    let status = 'IN_STOCK';
    let stockCount = null;

    if (stockInfo) {
      stockCount = stockInfo.availableStock;
      status = stockInfo.stockStatus;
    }

    return {
      _id: v.id,
      size: v.size,
      quantity: v.quantity, // Size
      stockCount: stockCount, // Inventory
      stockStatus: status,
      sku: variantSku,
      lowStockThreshold: v.lowStockThreshold || 10,
      mrp: Number(v.mrp || 0),
      sellingPrice: Number(v.sellingPrice || 0),
      costPrice: Number(v.costPrice || 0),
      discountType: v.discountType || 'none',
      discountValue: Number(v.discountValue || 0),
      finalPrice: Number(v.finalPrice || v.sellingPrice || 0),
      isActive: v.isActive !== false
    };
  });

  // Calculate display price based on variants or base prices
  let displayPrice = {
    mrp: Number(p.basePriceMrp || 0),
    sellingPrice: Number(p.basePriceSelling || 0),
    currency: 'INR'
  };

  if (variants.length > 0) {
    const lowestPriceVariant = variants.reduce((prev, curr) => {
      return (curr.sellingPrice > 0 && curr.sellingPrice < prev.sellingPrice) ? curr : prev;
    }, variants[0]);
    if (lowestPriceVariant) {
      displayPrice = {
        mrp: lowestPriceVariant.mrp,
        sellingPrice: lowestPriceVariant.sellingPrice,
        currency: 'INR'
      };
    }
  }

  return {
    _id: p.id,
    productName: p.productName,
    productSlug: p.productSlug,
    oldSlugs: p.oldSlugs || [],
    tags: p.tags || [],
    shortDescription: p.shortDescription || '',
    longDescription: p.longDescription || '',
    sku: p.sku,
    status: p.status,
    rejectionReason: p.rejectionReason || null,
    gstRate: Number(p.gstRate || 18.00),
    isActive: p.isActive === true,
    isFeatured: p.isFeatured === true,
    totalSold: p.totalSold || 0,
    price: displayPrice,
    seo: p.seo || {},
    category: categoryObj || p.categoryId,
    hsnCode: hsnObj || p.hsnCodeId,
    images: images,
    variants: variants,
    createdAt: p.createdAt || p.created_on,
    updatedAt: p.updatedAt || p.updated_on
  };
};

exports.addProduct = async (req, res) => {
  try {
    let imagePaths = [];

    // Handle uploaded images
    const uploadValidator = require("../validators/upload.validator");
    if (req.files) {
      for (const fieldName in req.files) {
        const files = req.files[fieldName];
        for (const file of files) {
          const isValidSignature = await uploadValidator.validateImageSignature(file.path);
          if (!isValidSignature) {
            fs.unlinkSync(file.path);
            return res.status(400).json({
              outcome: false,
              message: `Malicious file detected! The file ${file.originalname} does not match its extension type.`
            });
          }

          const imagePath = `/product-upload/${file.filename}`;
          imagePaths.push({
            thumbnail: fieldName === 'thumbnail' ? imagePath : null,
            longImage: fieldName === 'longImage' ? imagePath : null,
            alt: req.body[`${fieldName}_alt`] || req.body[`${fieldName}Alt`] || '',
            title: req.body[`${fieldName}_title`] || req.body[`${fieldName}Title`] || ''
          });
        }
      }
    }

    let productData = {};

    // Decrypt data if encrypted
    if (req.body.encryptedData && req.body.iv) {
      try {
        const decryptedData = FrontendEncryptionService.decryptFromFrontend(
          req.body.encryptedData,
          req.body.iv
        );
        productData = JSON.parse(decryptedData);
      } catch (decryptError) {
        console.error("Decryption error:", decryptError);
        return res.status(400).json({
          data: null,
          outcome: false,
          message: "Failed to decrypt product data: " + decryptError.message
        });
      }
    } else if (req.body.data) {
      try {
        productData = JSON.parse(req.body.data);
      } catch (parseError) {
        console.error("JSON parse error:", parseError);
        return res.status(400).json({
          data: null,
          outcome: false,
          message: "Invalid JSON data: " + parseError.message
        });
      }
    } else {
      productData = { ...req.body };
      delete productData.thumbnail;
      delete productData.longImage;
      delete productData.encryptedData;
      delete productData.iv;
      delete productData.data;
    }

    const globalSku = productData.sku;
    let variantsWithSku = [];

    if (productData.variants && Array.isArray(productData.variants)) {
      variantsWithSku = productData.variants.map(v => ({
        size: v.size,
        quantity: v.quantity,
        sku: v.sku || globalSku,
        lowStockThreshold: v.lowStockThreshold || 10,
        mrp: cleanPrice(v.mrp),
        sellingPrice: cleanPrice(v.sellingPrice),
        costPrice: cleanPrice(v.costPrice),
        discountType: v.discountType || 'none',
        discountValue: cleanPrice(v.discountValue),
        finalPrice: cleanPrice(v.finalPrice || v.sellingPrice),
        isActive: true
      }));
    }

    let baseMrp = 0;
    let baseSelling = 0;

    if (variantsWithSku && variantsWithSku.length > 0) {
      const lowestPriceVariant = variantsWithSku.reduce((prev, curr) => {
        return (prev.sellingPrice < curr.sellingPrice) ? prev : curr;
      }, variantsWithSku[0]);

      if (lowestPriceVariant) {
        baseMrp = lowestPriceVariant.mrp;
        baseSelling = lowestPriceVariant.sellingPrice;
      }
    } else if (productData.price) {
      baseMrp = cleanPrice(productData.price.mrp);
      baseSelling = cleanPrice(productData.price.sellingPrice);
    }

    const savedProduct = await Product.create({
      productName: productData.productName,
      productSlug: productData.productSlug || productData.productName.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, ''),
      tags: productData.tags || [],
      shortDescription: productData.shortDescription || '',
      longDescription: productData.longDescription || '',
      sku: globalSku,
      categoryId: productData.category || productData.categoryId,
      hsnCodeId: productData.hsnCode || productData.hsnCodeId || null,
      status: 'PENDING_APPROVAL',
      isActive: false,
      basePriceMrp: baseMrp,
      basePriceSelling: baseSelling,
      seo: productData.seo || {}
    });

    // Create Variants
    if (variantsWithSku && variantsWithSku.length > 0) {
      await Promise.all(variantsWithSku.map(v => ProductVariantSql.create({
        product_id: savedProduct.id,
        size: v.size,
        quantity: v.quantity,
        sku: v.sku,
        lowStockThreshold: v.lowStockThreshold,
        mrp: v.mrp,
        sellingPrice: v.sellingPrice,
        costPrice: v.costPrice,
        discountType: v.discountType,
        discountValue: v.discountValue,
        finalPrice: v.finalPrice,
        isActive: v.isActive
      })));
    }

    // Create Images
    if (imagePaths && imagePaths.length > 0) {
      await Promise.all(imagePaths.map(img => ProductImageSql.create({
        product_id: savedProduct.id,
        thumbnail: img.thumbnail || null,
        longImage: img.longImage || null,
        alt: img.alt || '',
        title: img.title || ''
      })));
    }

    // Trigger Notification
    await NotificationSql.create({
      recipientRole: 'SUPER_ADMIN',
      type: 'APPROVAL_NEEDED',
      message: `New Product Pending Approval: ${savedProduct.productName} (${savedProduct.sku})`,
      metadata: {
        entityId: savedProduct.id,
        entityType: 'Product'
      }
    });

    // Invalidate caches
    await invalidateProductCache();

    // Fetch complete populated product
    const completeProduct = await Product.findByPk(savedProduct.id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    res.status(201).json({
      data: formatProduct(completeProduct),
      outcome: true,
      message: "Product created successfully with variant prices."
    });

  } catch (error) {
    console.error("Error adding product:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error creating product: " + error.message
    });
  }
};

exports.getAllProducts = async (req, res) => {
  try {
    const { status, page = 1, limit = 10, search = '' } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const filter = {};
    if (status) filter.status = status;
    if (search) {
      filter[Op.or] = [
        { productName: { [Op.iLike]: `%${search}%` } },
        { sku: { [Op.iLike]: `%${search}%` } }
      ];
    }

    // Try cache only for default first page without status/search
    const isDefaultRequest = !status && !search && parseInt(page) === 1;
    if (isDefaultRequest) {
      const cached = await redis.get(ALL_PRODUCTS_CACHE);
      if (cached) {
        return res.status(200).json({ 
          data: cached.products, 
          total: cached.total,
          outcome: true, 
          message: "Products fetched from cache" 
        });
      }
    }

    const { count: total, rows: products } = await Product.findAndCountAll({
      where: filter,
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ],
      order: [['created_on', 'DESC']],
      limit: parseInt(limit),
      offset: skip
    });

    const formatted = products.map(p => formatProduct(p));

    if (isDefaultRequest) {
      await redis.set(ALL_PRODUCTS_CACHE, { products: formatted, total }, 3600);
    }

    res.status(200).json({
      data: formatted,
      total: total,
      outcome: true,
      message: "Products fetched successfully"
    });

  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching products: " + error.message
    });
  }
};

// Get only active products
exports.getActiveProducts = async (req, res) => {
  try {
    const cached = await redis.get(ACTIVE_PRODUCTS_CACHE);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "Active products fetched from cache" });

    const products = await Product.findAll({
      where: { isActive: true },
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ],
      order: [['created_on', 'DESC']]
    });

    const formatted = products.map(p => formatProduct(p));

    await redis.set(ACTIVE_PRODUCTS_CACHE, formatted, 3600);

    res.status(200).json({
      data: formatted,
      outcome: true,
      message: "Active products fetched successfully"
    });

  } catch (error) {
    console.error("Error fetching active products:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching active products: " + error.message
    });
  }
};

// Get only Featured AND Approved products
exports.getFeaturedProducts = async (req, res) => {
  try {
    const cached = await redis.get(FEATURED_PRODUCTS_CACHE);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "Featured products fetched from cache" });

    const products = await Product.findAll({
      where: {
        isFeatured: true,
        status: 'APPROVED'
      },
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ],
      order: [['created_on', 'DESC']]
    });

    const formatted = products.map(p => formatProduct(p));

    await redis.set(FEATURED_PRODUCTS_CACHE, formatted, 3600);

    res.status(200).json({
      data: formatted,
      outcome: true,
      message: "Featured products fetched successfully"
    });

  } catch (error) {
    console.error("Error fetching featured products:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching featured products: " + error.message
    });
  }
};

// Get only Approved AND Active products for dropdowns
exports.getApprovedActiveProducts = async (req, res) => {
  try {
    const products = await Product.findAll({
      where: {
        status: 'APPROVED',
        isActive: true
      },
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ],
      order: [['created_on', 'DESC']]
    });

    const formatted = products.map(p => formatProduct(p));

    res.status(200).json({
      data: formatted,
      outcome: true,
      message: "Approved and active products fetched successfully"
    });
  } catch (error) {
    console.error("Error fetching approved active products:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching approved active products: " + error.message
    });
  }
};

exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const cacheKey = `${PRODUCT_CACHE_PREFIX}${id}`;

    const cached = await redis.get(cacheKey);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "Product fetched from cache" });

    const product = await Product.findByPk(id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    if (!product) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Product not found"
      });
    }

    // Fetch Stock Data
    const stocks = await StockSql.findAll({ where: { productId: id } });

    const formatted = formatProduct(product, stocks);

    await redis.set(cacheKey, formatted, 3600);

    res.status(200).json({
      data: formatted,
      outcome: true,
      message: "Product fetched successfully"
    });

  } catch (error) {
    console.error("Error fetching product:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching product: " + error.message
    });
  }
};

exports.getProductBySlug = async (req, res) => {
  try {
    const { slug } = req.params;

    const searchSlug = slug.startsWith('/') ? slug : '/' + slug;
    const strippedSlug = slug.replace(/^\/+/, '');

    const product = await Product.findOne({
      where: {
        [Op.or]: [
          { productSlug: slug },
          { productSlug: searchSlug },
          { productSlug: strippedSlug },
          { oldSlugs: { [Op.contains]: [slug] } },
          { oldSlugs: { [Op.contains]: [searchSlug] } },
          { oldSlugs: { [Op.contains]: [strippedSlug] } }
        ]
      },
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    if (!product) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Product not found"
      });
    }

    const isOldSlug = product.productSlug !== slug &&
      product.productSlug !== searchSlug &&
      product.productSlug !== strippedSlug;

    // Fetch Stock Data
    const stocks = await StockSql.findAll({ where: { productId: product.id } });

    const formatted = formatProduct(product, stocks);

    res.status(200).json({
      data: formatted,
      outcome: true,
      message: "Product fetched successfully",
      redirect: isOldSlug,
      newSlug: isOldSlug ? product.productSlug : null
    });
  } catch (error) {
    console.error("Error fetching product by slug:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching product: " + error.message
    });
  }
};

exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;

    let productData = {};

    // Decrypt if needed
    if (req.body.encryptedData && req.body.iv) {
      try {
        const decryptedData = FrontendEncryptionService.decryptFromFrontend(
          req.body.encryptedData,
          req.body.iv
        );
        productData = JSON.parse(decryptedData);
      } catch (decryptError) {
        return res.status(400).json({
          outcome: false,
          message: "Failed to decrypt data"
        });
      }
    } else if (req.body.data) {
      productData = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body.data;
    } else {
      productData = req.body;
    }

    const product = await Product.findByPk(id, {
      include: [
        { model: ProductImageSql, as: 'images' },
        { model: ProductVariantSql, as: 'variants' }
      ]
    });
    if (!product) {
      return res.status(404).json({ outcome: false, message: "Product not found" });
    }

    // Prepare update object
    const updateObj = { ...productData };
    delete updateObj.encryptedData;
    delete updateObj.iv;
    delete updateObj.data;
    delete updateObj.existingImages;
    delete updateObj.replaceThumbnailIndex;
    delete updateObj.replaceLongImageIndex;
    
    // Sanitize values
    if (updateObj.hsnCode === "" || updateObj.hsnCode === null) updateObj.hsnCodeId = null;
    else if (updateObj.hsnCode) updateObj.hsnCodeId = updateObj.hsnCode;

    if (updateObj.category === "" || updateObj.category === null) delete updateObj.categoryId;
    else if (updateObj.category) updateObj.categoryId = updateObj.category;

    // Handle Slug History for 301 Redirects
    if (updateObj.productSlug && updateObj.productSlug !== product.productSlug) {
      const oldSlugs = product.oldSlugs || [];
      if (!oldSlugs.includes(product.productSlug)) {
        updateObj.oldSlugs = [...oldSlugs, product.productSlug];
      }
    }

    // Special handling for clearing images
    if ((!req.files || Object.keys(req.files).length === 0) &&
      updateObj.images && Array.isArray(updateObj.images) && updateObj.images.length === 0) {

      const currentImages = product.images || [];
      currentImages.forEach(img => {
        if (img.thumbnail) {
          try {
            const p = path.join(__dirname, "../../product-upload", path.basename(img.thumbnail));
            if (fs.existsSync(p)) fs.unlinkSync(p);
          } catch (e) { console.error("Error deleting thumbnail:", e); }
        }
        if (img.longImage) {
          try {
            const p = path.join(__dirname, "../../product-upload", path.basename(img.longImage));
            if (fs.existsSync(p)) fs.unlinkSync(p);
          } catch (e) { console.error("Error deleting longImage:", e); }
        }
      });

      await ProductImageSql.destroy({ where: { product_id: product.id } });
    }

    // Handle Alt/Title updates on existing images
    if (req.body.existingImages) {
      try {
        const existingUpdates = JSON.parse(req.body.existingImages);
        for (const update of existingUpdates) {
          const img = product.images[update.index];
          if (img) {
            if (update.alt !== undefined) img.alt = update.alt;
            if (update.title !== undefined) img.title = update.title;
            await img.save();
          }
        }
      } catch (e) {
        console.error("Error parsing existingImages:", e);
      }
    }

    // Handle New Images (Replacements or Adds)
    if (req.files) {
      // Thumbnail handling
      if (req.files.thumbnail && req.files.thumbnail.length > 0) {
        const file = req.files.thumbnail[0];
        const newThumbnailPath = `/product-upload/${file.filename}`;

        if (req.body.replaceThumbnailIndex !== undefined && req.body.replaceThumbnailIndex !== null && req.body.replaceThumbnailIndex !== '') {
          const idx = parseInt(req.body.replaceThumbnailIndex);
          const img = product.images[idx];
          if (!isNaN(idx) && img) {
            if (img.thumbnail) {
              try {
                const oldPath = path.join(__dirname, "../../product-upload", path.basename(img.thumbnail));
                if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
              } catch (err) { console.error("Error deleting old thumbnail:", err); }
            }
            img.thumbnail = newThumbnailPath;
            if (req.body.thumbnail_alt || req.body.thumbnailAlt) img.alt = req.body.thumbnail_alt || req.body.thumbnailAlt;
            if (req.body.thumbnail_title || req.body.thumbnailTitle) img.title = req.body.thumbnail_title || req.body.thumbnailTitle;
            await img.save();
          } else {
            await ProductImageSql.create({
              product_id: product.id,
              thumbnail: newThumbnailPath,
              alt: req.body.thumbnail_alt || req.body.thumbnailAlt || '',
              title: req.body.thumbnail_title || req.body.thumbnailTitle || ''
            });
          }
        } else {
          await ProductImageSql.create({
            product_id: product.id,
            thumbnail: newThumbnailPath,
            alt: req.body.thumbnail_alt || req.body.thumbnailAlt || '',
            title: req.body.thumbnail_title || req.body.thumbnailTitle || ''
          });
        }
      }

      // Long Image handling
      if (req.files.longImage && req.files.longImage.length > 0) {
        const files = req.files.longImage;
        let replaceIndices = [];
        if (req.body.replaceLongImageIndex) {
          if (Array.isArray(req.body.replaceLongImageIndex)) {
            replaceIndices = req.body.replaceLongImageIndex.map(i => parseInt(i));
          } else {
            replaceIndices = [parseInt(req.body.replaceLongImageIndex)];
          }
        }

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const newLongImagePath = `/product-upload/${file.filename}`;

          if (i < replaceIndices.length && !isNaN(replaceIndices[i])) {
            const idx = replaceIndices[i];
            const img = product.images[idx];
            if (img) {
              if (img.longImage) {
                try {
                  const oldPath = path.join(__dirname, "../../product-upload", path.basename(img.longImage));
                  if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
                } catch (err) { console.error("Error deleting old longImage:", err); }
              }
              img.longImage = newLongImagePath;
              if (req.body.longImage_alt || req.body.longImageAlt) img.alt = req.body.longImage_alt || req.body.longImageAlt;
              if (req.body.longImage_title || req.body.longImageTitle) img.title = req.body.longImage_title || req.body.longImageTitle;
              await img.save();
            }
          } else {
            await ProductImageSql.create({
              product_id: product.id,
              longImage: newLongImagePath,
              alt: req.body.longImage_alt || req.body.longImageAlt || '',
              title: req.body.longImage_title || req.body.longImageTitle || ''
            });
          }
        }
      }
    }

    // Handle Variant Updates & Prices
    if (productData.variants && Array.isArray(productData.variants)) {
      const globalSku = updateObj.sku || product.sku;

      // Sync Variants
      const updatedVariantIds = [];
      const cleanedVariants = productData.variants.map(v => {
        const calculatedFinalPrice = cleanPrice(v.finalPrice || v.sellingPrice);
        return {
          ...v,
          mrp: cleanPrice(v.mrp),
          sellingPrice: cleanPrice(v.sellingPrice),
          costPrice: cleanPrice(v.costPrice),
          discountValue: cleanPrice(v.discountValue),
          finalPrice: calculatedFinalPrice
        };
      });

      for (const v of cleanedVariants) {
        let variantSku = v.sku || globalSku;
        if (!variantSku && v._id) {
          const existing = product.variants.find(item => Number(item.id) === Number(v._id));
          if (existing) variantSku = existing.sku;
        }
        if (!variantSku) {
          variantSku = `${product.sku}-${v.size}`;
        }

        if (v._id) {
          // Update existing variant
          await ProductVariantSql.update({
            size: v.size,
            quantity: v.quantity,
            sku: variantSku,
            lowStockThreshold: v.lowStockThreshold || 10,
            mrp: v.mrp,
            sellingPrice: v.sellingPrice,
            costPrice: v.costPrice,
            discountType: v.discountType || 'none',
            discountValue: v.discountValue,
            finalPrice: v.finalPrice,
            isActive: v.isActive !== false
          }, {
            where: { id: v._id }
          });
          updatedVariantIds.push(Number(v._id));
        } else {
          // Create new variant
          const newVar = await ProductVariantSql.create({
            product_id: product.id,
            size: v.size,
            quantity: v.quantity,
            sku: variantSku,
            lowStockThreshold: v.lowStockThreshold || 10,
            mrp: v.mrp,
            sellingPrice: v.sellingPrice,
            costPrice: v.costPrice,
            discountType: v.discountType || 'none',
            discountValue: v.discountValue,
            finalPrice: v.finalPrice,
            isActive: true
          });
          updatedVariantIds.push(newVar.id);
        }
      }

      // Recalculate display price based on lowest price variant
      if (cleanedVariants.length > 0) {
        const lowestPriceVariant = cleanedVariants.reduce((prev, curr) => {
          return (Number(prev.sellingPrice) < Number(curr.sellingPrice)) ? prev : curr;
        }, cleanedVariants[0]);

        if (lowestPriceVariant) {
          updateObj.basePriceMrp = lowestPriceVariant.mrp;
          updateObj.basePriceSelling = lowestPriceVariant.sellingPrice;
        }
      }
    } else {
      // No variants in update payload; clean base prices directly if present
      if (updateObj.basePriceMrp !== undefined) updateObj.basePriceMrp = cleanPrice(updateObj.basePriceMrp);
      if (updateObj.basePriceSelling !== undefined) updateObj.basePriceSelling = cleanPrice(updateObj.basePriceSelling);
      if (productData.price) {
        updateObj.basePriceMrp = cleanPrice(productData.price.mrp);
        updateObj.basePriceSelling = cleanPrice(productData.price.sellingPrice);
      }
    }

    await Product.update(updateObj, { where: { id: product.id } });

    // Invalidate caches
    await invalidateProductCache(id);

    // Fetch refreshed complete product
    const refreshed = await Product.findByPk(id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    res.status(200).json({
      data: formatProduct(refreshed),
      outcome: true,
      message: "Product updated successfully"
    });

  } catch (error) {
    console.error("Error updating product:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error updating product: " + error.message
    });
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const productToDelete = await Product.findByPk(id, {
      include: [{ model: ProductImageSql, as: 'images' }]
    });

    if (!productToDelete) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Product not found"
      });
    }

    // Delete associated physical files
    if (productToDelete.images && productToDelete.images.length > 0) {
      productToDelete.images.forEach(image => {
        if (image.thumbnail) {
          const thumbnailPath = path.join(__dirname, "../../product-upload", path.basename(image.thumbnail));
          if (fs.existsSync(thumbnailPath)) fs.unlinkSync(thumbnailPath);
        }
        if (image.longImage) {
          const longImagePath = path.join(__dirname, "../../product-upload", path.basename(image.longImage));
          if (fs.existsSync(longImagePath)) fs.unlinkSync(longImagePath);
        }
      });
    }

    // CASCADE delete variants and images via database relations or manual
    await ProductImageSql.destroy({ where: { product_id: id } });
    await ProductVariantSql.destroy({ where: { product_id: id } });
    await StockSql.destroy({ where: { product_id: id } });
    await Product.destroy({ where: { id: id } });

    // Invalidate caches
    await invalidateProductCache(id);

    res.status(200).json({
      data: null,
      outcome: true,
      message: "Product deleted successfully"
    });

  } catch (error) {
    console.error("Error deleting product:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error deleting product: " + error.message
    });
  }
};

// Delete specific image from a product
exports.deleteProductImage = async (req, res) => {
  try {
    const { id, imageIndex } = req.params;

    const product = await Product.findByPk(id, {
      include: [{ model: ProductImageSql, as: 'images' }]
    });

    if (!product) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Product not found"
      });
    }

    const idx = parseInt(imageIndex);
    if (!product.images || idx < 0 || idx >= product.images.length) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Image not found"
      });
    }

    const imageToDelete = product.images[idx];

    // Delete the physical files
    if (imageToDelete.thumbnail) {
      const thumbnailPath = path.join(__dirname, "../../product-upload", path.basename(imageToDelete.thumbnail));
      if (fs.existsSync(thumbnailPath)) fs.unlinkSync(thumbnailPath);
    }

    if (imageToDelete.longImage) {
      const longImagePath = path.join(__dirname, "../../product-upload", path.basename(imageToDelete.longImage));
      if (fs.existsSync(longImagePath)) fs.unlinkSync(longImagePath);
    }

    // Delete from SQL
    await ProductImageSql.destroy({ where: { id: imageToDelete.id } });

    // Refetch complete product
    const updatedProduct = await Product.findByPk(id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    res.status(200).json({
      data: formatProduct(updatedProduct),
      outcome: true,
      message: "Image deleted successfully"
    });
  } catch (error) {
    console.error("Error deleting product image:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error deleting product image: " + error.message
    });
  }
};

// Get all categories for dropdown
exports.getAllCategories = async (req, res) => {
  try {
    const categories = await CategorySql.findAll({
      where: { isActive: true },
      attributes: ['categoryName', 'id']
    });

    // Remap id to _id for front-end compatibility
    const formatted = categories.map(c => ({
      _id: c.id,
      categoryName: c.categoryName
    }));

    res.status(200).json({
      data: formatted,
      outcome: true,
      message: "Categories fetched successfully"
    });
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching categories: " + error.message
    });
  }
};

// Upload images to an existing product
exports.uploadProductImages = async (req, res) => {
  try {
    const { id } = req.params;

    const existingProduct = await Product.findByPk(id, {
      include: [{ model: ProductImageSql, as: 'images' }]
    });

    if (!existingProduct) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Product not found"
      });
    }

    if (req.files) {
      // Handle thumbnail (replace existing thumbnail if exists, else create new)
      if (req.files.thumbnail && req.files.thumbnail.length > 0) {
        const file = req.files.thumbnail[0];
        const imagePath = `/product-upload/${file.filename}`;

        const existingThumbnail = (existingProduct.images || []).find(img => img.thumbnail);
        if (existingThumbnail) {
          // Delete old file
          try {
            const oldPath = path.join(__dirname, "../../product-upload", path.basename(existingThumbnail.thumbnail));
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
          } catch (err) { console.error("Error deleting old thumbnail:", err); }

          existingThumbnail.thumbnail = imagePath;
          existingThumbnail.alt = req.body.thumbnail_alt || req.body.thumbnailAlt || existingThumbnail.alt || '';
          existingThumbnail.title = req.body.thumbnail_title || req.body.thumbnailTitle || existingThumbnail.title || '';
          await existingThumbnail.save();
        } else {
          await ProductImageSql.create({
            product_id: existingProduct.id,
            thumbnail: imagePath,
            alt: req.body.thumbnail_alt || req.body.thumbnailAlt || '',
            title: req.body.thumbnail_title || req.body.thumbnailTitle || ''
          });
        }
      }

      // Handle long images
      if (req.files.longImage && req.files.longImage.length > 0) {
        for (let index = 0; index < req.files.longImage.length; index++) {
          const file = req.files.longImage[index];
          const imagePath = `/product-upload/${file.filename}`;
          const altKey = `longImage_alt_${index}`;
          const altKeyCamel = `longImageAlt_${index}`;
          const titleKey = `longImage_title_${index}`;
          const titleKeyCamel = `longImageTitle_${index}`;

          await ProductImageSql.create({
            product_id: existingProduct.id,
            longImage: imagePath,
            alt: req.body[altKey] || req.body[altKeyCamel] || req.body.longImage_alt || req.body.longImageAlt || '',
            title: req.body[titleKey] || req.body[titleKeyCamel] || req.body.longImage_title || req.body.longImageTitle || ''
          });
        }
      }
    }

    // Refetch complete product
    const updated = await Product.findByPk(id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    res.status(200).json({
      data: formatProduct(updated),
      outcome: true,
      message: "Images uploaded successfully"
    });
  } catch (error) {
    console.error("Error uploading product images:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error uploading product images: " + error.message
    });
  }
};

// Add a new variant to a product
exports.addVariantToProduct = async (req, res) => {
  try {
    const { id } = req.params;
    let variantData = req.body;

    // Decrypt data if encrypted
    if (req.body.encryptedData && req.body.iv) {
      try {
        const decryptedData = FrontendEncryptionService.decryptFromFrontend(
          req.body.encryptedData,
          req.body.iv
        );
        variantData = JSON.parse(decryptedData);
      } catch (decryptError) {
        return res.status(400).json({
          data: null,
          outcome: false,
          message: "Failed to decrypt variant data: " + decryptError.message
        });
      }
    }

    if (!variantData.size) {
      return res.status(400).json({
        data: null,
        outcome: false,
        message: "Size is required for variants"
      });
    }

    const product = await Product.findByPk(id, {
      include: [{ model: ProductVariantSql, as: 'variants' }]
    });
    if (!product) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Product not found"
      });
    }

    const exists = product.variants.find(v => v.size === variantData.size);
    if (exists) {
      return res.status(400).json({
        data: null,
        outcome: false,
        message: "Variant with this size already exists"
      });
    }

    const calculatedFinalPrice = variantData.finalPrice || variantData.sellingPrice || 0;

    await ProductVariantSql.create({
      product_id: product.id,
      size: variantData.size,
      quantity: variantData.quantity || 0,
      sku: variantData.sku || `${product.sku}-${variantData.size}`,
      mrp: variantData.mrp || 0,
      sellingPrice: variantData.sellingPrice || 0,
      costPrice: variantData.costPrice || 0,
      discountType: variantData.discountType || 'none',
      discountValue: variantData.discountValue || 0,
      finalPrice: calculatedFinalPrice,
      lowStockThreshold: variantData.lowStockThreshold || 10,
      isActive: true
    });

    const refreshed = await Product.findByPk(id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    res.status(200).json({
      data: formatProduct(refreshed),
      outcome: true,
      message: "Variant added successfully"
    });

  } catch (error) {
    console.error("Error adding variant:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error adding variant: " + error.message
    });
  }
};

// Get all variants for a product
exports.getProductVariants = async (req, res) => {
  try {
    const { id } = req.params;
    const variants = await ProductVariantSql.findAll({ where: { product_id: id } });

    res.status(200).json({
      data: variants.map(v => ({
        _id: v.id,
        size: v.size,
        quantity: v.quantity,
        sku: v.sku,
        isActive: v.isActive
      })),
      outcome: true,
      message: "Product variants fetched successfully"
    });
  } catch (error) {
    console.error("Error fetching product variants:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching product variants: " + error.message
    });
  }
};

// Update a specific variant of a product
exports.updateProductVariant = async (req, res) => {
  try {
    const { id, variantId } = req.params;
    let variantData = req.body;

    if (req.body.encryptedData && req.body.iv) {
      try {
        const decryptedData = FrontendEncryptionService.decryptFromFrontend(
          req.body.encryptedData,
          req.body.iv
        );
        variantData = JSON.parse(decryptedData);
      } catch (decryptError) {
        return res.status(400).json({
          data: null,
          outcome: false,
          message: "Failed to decrypt variant data: " + decryptError.message
        });
      }
    }

    const variant = await ProductVariantSql.findOne({ where: { id: variantId, product_id: id } });
    if (!variant) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Variant not found"
      });
    }

    if (variantData.size) variant.size = variantData.size;
    if (variantData.quantity !== undefined) variant.quantity = variantData.quantity;
    if (variantData.isActive !== undefined) variant.isActive = variantData.isActive;
    
    // Also support updating price fields if provided
    if (variantData.mrp !== undefined) variant.mrp = cleanPrice(variantData.mrp);
    if (variantData.sellingPrice !== undefined) variant.sellingPrice = cleanPrice(variantData.sellingPrice);
    if (variantData.costPrice !== undefined) variant.costPrice = cleanPrice(variantData.costPrice);
    if (variantData.discountValue !== undefined) variant.discountValue = cleanPrice(variantData.discountValue);
    if (variantData.finalPrice !== undefined) {
      variant.finalPrice = cleanPrice(variantData.finalPrice);
    } else if (variantData.sellingPrice !== undefined) {
      variant.finalPrice = cleanPrice(variantData.sellingPrice);
    }

    await variant.save();

    // Recalculate and synchronize parent product base price
    const allVariants = await ProductVariantSql.findAll({ where: { product_id: id } });
    if (allVariants && allVariants.length > 0) {
      const lowestPriceVariant = allVariants.reduce((prev, curr) => {
        return (Number(prev.sellingPrice) < Number(curr.sellingPrice)) ? prev : curr;
      }, allVariants[0]);
      if (lowestPriceVariant) {
        await Product.update({
          basePriceMrp: cleanPrice(lowestPriceVariant.mrp),
          basePriceSelling: cleanPrice(lowestPriceVariant.sellingPrice)
        }, { where: { id } });
      }
    }

    const refreshed = await Product.findByPk(id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    res.status(200).json({
      data: formatProduct(refreshed),
      outcome: true,
      message: "Variant updated successfully"
    });
  } catch (error) {
    console.error("Error updating product variant:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error updating variant: " + error.message
    });
  }
};

// Toggle variant active status
exports.toggleProductVariantStatus = async (req, res) => {
  try {
    const { id, variantId } = req.params;

    const variant = await ProductVariantSql.findOne({ where: { id: variantId, product_id: id } });
    if (!variant) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Variant not found"
      });
    }

    variant.isActive = !variant.isActive;
    await variant.save();

    const refreshed = await Product.findByPk(id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    res.status(200).json({
      data: formatProduct(refreshed),
      outcome: true,
      message: `Variant ${variant.isActive ? "activated" : "deactivated"} successfully`
    });
  } catch (error) {
    console.error("Error toggling product variant status:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error toggling variant status: " + error.message
    });
  }
};

// Delete a specific variant from a product
exports.deleteProductVariant = async (req, res) => {
  try {
    const { id, variantId } = req.params;

    const variant = await ProductVariantSql.findOne({ where: { id: variantId, product_id: id } });
    if (!variant) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Variant not found"
      });
    }

    await ProductVariantSql.destroy({ where: { id: variantId } });

    const refreshed = await Product.findByPk(id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });

    res.status(200).json({
      data: formatProduct(refreshed),
      outcome: true,
      message: "Variant deleted successfully"
    });
  } catch (error) {
    console.error("Error deleting product variant:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error deleting variant: " + error.message
    });
  }
};

// Update Product Approval Status
exports.updateProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejectionReason } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({
        data: null,
        outcome: false,
        message: "Invalid status. Use APPROVED or REJECTED."
      });
    }

    const updateData = { status };
    if (status === 'APPROVED') {
      updateData.isActive = true;
      updateData.rejectionReason = null;
    } else if (status === 'REJECTED') {
      updateData.isActive = false;
      updateData.rejectionReason = rejectionReason;
    }

    await Product.update(updateData, { where: { id } });

    const product = await Product.findByPk(id);

    // Invalidate Cache
    await invalidateProductCache(id);

    // Notification Logic
    await NotificationSql.create({
      recipientRole: 'ADMIN',
      type: 'STATUS_CHANGE',
      message: `Product '${product.productName}' has been ${status === 'APPROVED' ? 'Approved' : 'Rejected'}.`,
      metadata: {
        entityId: product.id,
        entityType: 'Product'
      }
    });

    res.status(200).json({
      data: formatProduct(product),
      outcome: true,
      message: `Product status updated to ${status}`
    });

  } catch (error) {
    console.error("Error updating product status:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error updating status: " + error.message
    });
  }
};

// Bulk Upload Products
exports.bulkUploadProducts = async (req, res) => {
  try {
    const excelFile = req.files && req.files['file'] ? req.files['file'][0] : null;
    const zipFile = req.files && req.files['zip'] ? req.files['zip'][0] : null;

    if (!excelFile) {
      return res.status(400).json({ outcome: false, message: "No Excel/CSV file uploaded" });
    }

    let workbook;
    try {
      workbook = XLSX.readFile(excelFile.path);
    } catch (readErr) {
      if (fs.existsSync(excelFile.path)) fs.unlinkSync(excelFile.path);
      if (zipFile && fs.existsSync(zipFile.path)) fs.unlinkSync(zipFile.path);
      return res.status(400).json({ outcome: false, message: "Failed to read file. Ensure it is a valid CSV or Excel file." });
    }

    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

    if (jsonData.length === 0) {
      if (fs.existsSync(excelFile.path)) fs.unlinkSync(excelFile.path);
      if (zipFile && fs.existsSync(zipFile.path)) fs.unlinkSync(zipFile.path);
      return res.status(400).json({ outcome: false, message: "File is empty or has no data rows" });
    }

    let zipEntries = [];
    let zip = null;
    const AdmZip = require("adm-zip");
    if (zipFile) {
      zip = new AdmZip(zipFile.path);
      zipEntries = zip.getEntries();
    }

    const results = {
      total: jsonData.length,
      success: 0,
      failed: 0,
      errors: []
    };

    const targetDir = path.join(__dirname, '../../product-upload');
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

    // Extract all ZIP entries immediately if zip exists
    const extractedFilesMap = {};
    const normalizeZipKey = (key) => key ? key.trim().toLowerCase().replace(/\\/g, '/') : "";
    const normalizeBaseZipKey = (key) => key ? path.basename(key).trim().toLowerCase().replace(/\\/g, '/') : "";
    const normalizeNoExtZipKey = (key) => {
      if (!key) return "";
      const base = path.basename(key);
      return base.replace(/\.[^/.]+$/, "").trim().toLowerCase();
    };

    if (zip && zipEntries.length > 0) {
      console.log(`[Bulk Upload] Starting up-front ZIP extraction of all entries...`);
      zipEntries.forEach((entry) => {
        if (entry.isDirectory) return;
        try {
          const entryData = entry.getData();
          if (entryData && entryData.length > 0) {
            const extension = path.extname(entry.entryName) || '.jpg';
            const baseName = path.basename(entry.entryName, extension);
            const cleanBaseName = baseName.replace(/[^a-zA-Z0-9_-]/g, '_');
            const uniqueName = `zip-${Date.now()}-${Math.floor(Math.random() * 1000000)}-${cleanBaseName}${extension}`;
            
            fs.writeFileSync(path.join(targetDir, uniqueName), entryData);
            
            const publicPath = `/product-upload/${uniqueName}`;
            const fullKey = normalizeZipKey(entry.entryName);
            const baseKey = normalizeBaseZipKey(entry.entryName);
            const noExtKey = normalizeNoExtZipKey(entry.entryName);

            if (fullKey) extractedFilesMap[fullKey] = publicPath;
            if (baseKey) extractedFilesMap[baseKey] = publicPath;
            if (noExtKey) extractedFilesMap[noExtKey] = publicPath;
          }
        } catch (err) {
          console.error(`[Bulk Upload] Failed to extract ZIP entry '${entry.entryName}':`, err);
        }
      });
      console.log(`[Bulk Upload] Finished extracting all ZIP entries. Total items mapped: ${Object.keys(extractedFilesMap).length}`);
    }

    // Robust key normalization
    const normalizeKey = (key) => key.trim().toLowerCase().replace(/[\s_-]/g, '');

    for (let i = 0; i < jsonData.length; i++) {
      const row = jsonData[i];

      const normalizedRow = {};
      Object.keys(row).forEach(key => {
        normalizedRow[normalizeKey(key)] = row[key];
      });

      const getValue = (val) => {
        if (val === undefined || val === null) return "";
        return String(val).trim();
      };

      try {
        const productName = getValue(normalizedRow['productname'] || normalizedRow['name'] || normalizedRow['categoryname']);
        const productSlug = getValue(normalizedRow['productslug'] || normalizedRow['slug']);
        const sku = getValue(normalizedRow['sku'] || normalizedRow['mastersku'] || normalizedRow['productsku']);
        const categoryName = getValue(normalizedRow['category'] || normalizedRow['categoryname']);
        const hsnCode = getValue(normalizedRow['hsncode'] || normalizedRow['hsn']);
        const quantity = getValue(normalizedRow['quantity'] || normalizedRow['stock'] || normalizedRow['qty']);
        const mrp = getValue(normalizedRow['mrp'] || normalizedRow['maximumretailprice'] || normalizedRow['listprice']);
        let sellingPrice = getValue(normalizedRow['sellingprice'] || normalizedRow['price'] || normalizedRow['rate'] || normalizedRow['saleprice']);
        let size = getValue(normalizedRow['size'] || normalizedRow['weight'] || normalizedRow['volume'] || normalizedRow['uom']);
        
        if (!sellingPrice && mrp) {
          sellingPrice = mrp;
        }

        if (!size && productName) {
          const sizeMatch = productName.match(/(\d+\s*(ml|g|gms|kg|l|oz|pcs))/i);
          if (sizeMatch) {
            size = sizeMatch[0];
          }
        }

        const costPrice = getValue(normalizedRow['costprice'] || normalizedRow['purchaseprice'] || "0");
        const discountType = getValue(normalizedRow['discounttype'] || 'none').toLowerCase();
        const discountValue = Number(getValue(normalizedRow['discountvalue'] || "0"));
        const finalPrice = getValue(normalizedRow['finalprice'] || normalizedRow['discountedprice']);
        const tags = getValue(normalizedRow['tags'] || '');
        const shortDescription = getValue(normalizedRow['shortdescription'] || normalizedRow['productdescription'] || normalizedRow['description'] || '');
        const longDescription = getValue(normalizedRow['longdescription'] || '');

        const thumbnailFile = normalizedRow['thumbnail'] || normalizedRow['thumbnailname'] || normalizedRow['mainimage'];
        const galleryFile = normalizedRow['gallery'] || normalizedRow['longimage'] || normalizedRow['galleryimage'] || normalizedRow['extraimages'];

        const missingFields = [];
        if (!productName) missingFields.push("Product Name");
        if (!sku) missingFields.push("SKU/Master SKU");
        if (!categoryName) missingFields.push("Category");
        if (!size) missingFields.push("Size");
        if (!quantity) missingFields.push("Quantity");
        if (!mrp) missingFields.push("MRP");
        if (!sellingPrice) missingFields.push("Selling Price");

        if (missingFields.length > 0) {
          if (!productName && !sku && !categoryName) continue;
          throw new Error(`Missing required fields: ${missingFields.join(", ")}`);
        }

        // Find Category
        let category = await CategorySql.findOne({
          where: {
            categoryName: { [Op.iLike]: categoryName }
          }
        });

        if (!category) {
          // Attempt slug lookup as fallback
          const computedSlug = categoryName.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');
          category = await CategorySql.findOne({
            where: {
              slug: computedSlug
            }
          });
        }

        if (!category) {
          throw new Error(`Category '${categoryName}' not found`);
        }

        // Find HSN Code
        let hsnCodeId = null;
        if (hsnCode) {
          const hsnStr = String(hsnCode).trim();
          let hsnDoc = await HsnSql.findOne({
            where: {
              hsnCode: hsnStr
            }
          });
          
          if (!hsnDoc && /^\d+$/.test(hsnStr)) {
            // Secondary fallback: search by primary key hsn_id
            hsnDoc = await HsnSql.findByPk(Number(hsnStr));
          }

          if (hsnDoc) {
            hsnCodeId = hsnDoc.id;
          }
        }

        const findZipEntryPath = (filename) => {
          if (!filename) return null;
          let cleanName = filename.trim();
          try {
            cleanName = decodeURIComponent(cleanName);
          } catch (e) {}

          const fullKey = normalizeZipKey(cleanName);
          const baseKey = normalizeBaseZipKey(cleanName);
          const noExtKey = normalizeNoExtZipKey(cleanName);

          return extractedFilesMap[fullKey] || extractedFilesMap[baseKey] || extractedFilesMap[noExtKey] || null;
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

        let thumbnailPath = null;
        const uploadedGalleryPaths = [];

        if (thumbnailFile) {
          thumbnailPath = findZipEntryPath(thumbnailFile);
          if (thumbnailPath) {
            console.log(`[Bulk Upload] Found thumbnail in pre-extracted ZIP: '${thumbnailFile}' -> '${thumbnailPath}'`);
          } else {
            console.warn(`[Bulk Upload] Thumbnail file '${thumbnailFile}' not found in pre-extracted ZIP, using fallback`);
            thumbnailPath = formatImagePathFallback(thumbnailFile);
          }
        }

        if (galleryFile) {
          const filenames = galleryFile.split(/[\n,]/).map(f => f.trim()).filter(f => f);

          for (let gIdx = 0; gIdx < filenames.length; gIdx++) {
            const fileItem = filenames[gIdx];
            let matchedGPath = findZipEntryPath(fileItem);
            if (matchedGPath) {
              console.log(`[Bulk Upload] Found gallery image in pre-extracted ZIP: '${fileItem}' -> '${matchedGPath}'`);
            } else {
              console.warn(`[Bulk Upload] Gallery image '${fileItem}' not found in pre-extracted ZIP, using fallback`);
              matchedGPath = formatImagePathFallback(fileItem);
            }
            if (matchedGPath) {
              uploadedGalleryPaths.push(matchedGPath);
            }
          }
        }

        // Search existing Product
        let product = await Product.findOne({
          where: {
            productName: { [Op.iLike]: productName }
          }
        });
        
        let isNewProduct = false;
        const tagsArray = tags ? tags.split(',').map(t => t.trim()) : [];
        const slug = productSlug || productName.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');

        if (!product) {
          product = await Product.create({
            productName,
            productSlug: slug,
            categoryId: category.id,
            hsnCodeId: hsnCodeId,
            sku: sku.split('-')[0],
            tags: tagsArray,
            shortDescription: shortDescription,
            longDescription: longDescription,
            status: 'PENDING_APPROVAL',
            isActive: false,
            basePriceMrp: cleanPrice(mrp),
            basePriceSelling: cleanPrice(sellingPrice),
            seo: {}
          });
          isNewProduct = true;
        } else {
          product.categoryId = category.id;
          if (hsnCodeId) product.hsnCodeId = hsnCodeId;
          product.tags = tagsArray;
          if (shortDescription) product.shortDescription = shortDescription;
          if (longDescription) product.longDescription = longDescription;
          await product.save();
        }

        // Create Image rows
        if (thumbnailPath || uploadedGalleryPaths.length > 0) {
          // If updating an existing product, clear its old images to avoid accumulation/duplicates
          if (!isNewProduct) {
            const oldImages = await ProductImageSql.findAll({ where: { product_id: product.id } });
            for (const oldImg of oldImages) {
              if (oldImg.thumbnail) {
                try {
                  const p = path.join(targetDir, path.basename(oldImg.thumbnail));
                  if (fs.existsSync(p)) fs.unlinkSync(p);
                } catch (e) { console.error("Error deleting old thumbnail file:", e); }
              }
              if (oldImg.longImage) {
                try {
                  const p = path.join(targetDir, path.basename(oldImg.longImage));
                  if (fs.existsSync(p)) fs.unlinkSync(p);
                } catch (e) { console.error("Error deleting old longImage file:", e); }
              }
            }
            await ProductImageSql.destroy({ where: { product_id: product.id } });
          }

          // Create new ones in separate rows
          if (thumbnailPath) {
            await ProductImageSql.create({
              product_id: product.id,
              thumbnail: thumbnailPath,
              longImage: null,
              alt: productName,
              title: productName
            });
          }
          for (const gPath of uploadedGalleryPaths) {
            await ProductImageSql.create({
              product_id: product.id,
              thumbnail: null,
              longImage: gPath,
              alt: productName,
              title: productName
            });
          }
        }

        // Variant sync
        let calculatedFinalPrice = cleanPrice(sellingPrice);
        if (finalPrice) {
          calculatedFinalPrice = cleanPrice(finalPrice);
        } else if (discountType === 'percentage') {
          calculatedFinalPrice = cleanPrice(sellingPrice) - (cleanPrice(sellingPrice) * cleanPrice(discountValue) / 100);
        } else if (discountType === 'flat') {
          calculatedFinalPrice = cleanPrice(sellingPrice) - cleanPrice(discountValue);
        }

        const sizeStr = String(size).toLowerCase();
        let variant = await ProductVariantSql.findOne({
          where: {
            product_id: product.id,
            size: sizeStr
          }
        });

        if (!variant) {
          await ProductVariantSql.create({
            product_id: product.id,
            size: sizeStr,
            quantity: Number(quantity),
            sku: sku,
            mrp: cleanPrice(mrp),
            sellingPrice: cleanPrice(sellingPrice),
            costPrice: cleanPrice(costPrice) || 0,
            discountType: discountType,
            discountValue: cleanPrice(discountValue),
            finalPrice: calculatedFinalPrice,
            lowStockThreshold: 10,
            isActive: true
          });
        } else {
          variant.quantity = Number(quantity);
          variant.sku = sku;
          variant.mrp = cleanPrice(mrp);
          variant.sellingPrice = cleanPrice(sellingPrice);
          variant.costPrice = cleanPrice(costPrice) || 0;
          variant.discountType = discountType;
          variant.discountValue = cleanPrice(discountValue);
          variant.finalPrice = calculatedFinalPrice;
          await variant.save();
        }

        // Also update parent product's base prices dynamically based on lowest price variant
        const allVariants = await ProductVariantSql.findAll({ where: { product_id: product.id } });
        if (allVariants && allVariants.length > 0) {
          const lowestPriceVariant = allVariants.reduce((prev, curr) => {
            return (Number(prev.sellingPrice) < Number(curr.sellingPrice)) ? prev : curr;
          }, allVariants[0]);
          if (lowestPriceVariant) {
            product.basePriceMrp = lowestPriceVariant.mrp;
            product.basePriceSelling = lowestPriceVariant.sellingPrice;
            await product.save();
          }
        }

        if (isNewProduct) {
          await NotificationSql.create({
            recipientRole: 'SUPER_ADMIN',
            type: 'APPROVAL_NEEDED',
            message: `New Product Pending Approval (Bulk): ${product.productName}`,
            metadata: {
              entityId: product.id,
              entityType: 'Product'
            }
          });
        }

        results.success++;

      } catch (err) {
        results.failed++;
        results.errors.push(`Row ${i + 2}: ${err.message}`);
      }
    }

    if (fs.existsSync(excelFile.path)) fs.unlinkSync(excelFile.path);
    if (zipFile && fs.existsSync(zipFile.path)) fs.unlinkSync(zipFile.path);

    await invalidateProductCache();

    res.status(200).json({
      data: results,
      outcome: true,
      message: `Bulk upload processed. Success: ${results.success}, Failed: ${results.failed}`
    });
  } catch (error) {
    console.error("Error bulk uploading:", error);
    try {
      if (req.files) {
        if (req.files['file'] && fs.existsSync(req.files['file'][0].path)) fs.unlinkSync(req.files['file'][0].path);
        if (req.files['zip'] && fs.existsSync(req.files['zip'][0].path)) fs.unlinkSync(req.files['zip'][0].path);
      }
    } catch (e) { }
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error bulk uploading: " + error.message
    });
  }
};

exports.downloadProductSample = async (req, res) => {
  try {
    const workbook = XLSX.utils.book_new();

    const sampleData = [
      {
        'Product Name': 'Almond Oil',
        'Product Slug': 'almond-oil-100ml',
        'SKU': 'ALM-100',
        'Category': 'Hair Care',
        'HSN Code': '3305',
        'Size': '100ml',
        'Quantity': 50,
        'MRP': 500,
        'Selling Price': 450,
        'Cost Price': 300,
        'Discount Type': 'percentage',
        'Discount Value': 10,
        'Tags': 'oil, hair, organic',
        'Short Description': 'Pure almond oil for hair.',
        'Long Description': 'Detailed description about pure almond oil and its benefits...',
        'Thumbnail': 'almond_thumb.jpg',
        'Gallery': 'almond_banner.jpg'
      },
      {
        'Product Name': 'Almond Oil',
        'Product Slug': 'almond-oil-500ml',
        'SKU': 'ALM-500',
        'Category': 'Hair Care',
        'HSN Code': '3305',
        'Size': '500ml',
        'Quantity': 20,
        'MRP': 2000,
        'Selling Price': 1800,
        'Cost Price': 1200,
        'Discount Type': 'flat',
        'Discount Value': 200,
        'Tags': 'oil, hair, organic',
        'Short Description': 'Pure almond oil for hair.',
        'Long Description': 'Detailed description about pure almond oil and its benefits...',
        'Thumbnail': 'almond_thumb.jpg',
        'Gallery': 'almond_banner.jpg'
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sample Products');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=product_bulk_sample.xlsx');
    res.send(buffer);
  } catch (error) {
    console.error("Error downloading sample:", error);
    res.status(500).json({ outcome: false, message: "Error generating sample file" });
  }
};

exports.updateProductSEO = async (req, res) => {
  try {
    const { id } = req.params;
    const { seo } = req.body;

    if (!seo) {
      return res.status(400).json({ outcome: false, message: "SEO data is required" });
    }

    await Product.update({ seo }, { where: { id } });

    const refreshed = await Product.findByPk(id, { attributes: ["id", "productName", "productSlug", "seo"] });

    await invalidateProductCache(id);

    // Map id to _id for response compatibility
    const formatted = {
      _id: refreshed.id,
      productName: refreshed.productName,
      productSlug: refreshed.productSlug,
      seo: refreshed.seo
    };

    res.status(200).json({
      outcome: true,
      message: "Product SEO updated successfully",
      data: formatted
    });
  } catch (error) {
    console.error("Error updating product SEO:", error);
    res.status(500).json({ outcome: false, message: "Internal Server Error" });
  }
};

exports.bulkUploadProductSEO = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ outcome: false, message: "No file uploaded" });
    }

    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const jsonData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });

    const results = { total: jsonData.length, success: 0, failed: 0, errors: [] };

    for (const row of jsonData) {
      try {
        const identifier = row.SKU || row.sku || row.Slug || row.slug;
        if (!identifier) throw new Error("Missing SKU or Slug for identification");

        const product = await Product.findOne({
          where: {
            [Op.or]: [
              { sku: identifier },
              { productSlug: identifier }
            ]
          }
        });

        if (!product) throw new Error("Product not found");

        const seoData = {
          metaTitle: row["Meta Title"] || row.metaTitle,
          metaDescription: row["Meta Description"] || row.metaDescription,
          metaKeywords: row["Meta Keywords"] || row.metaKeywords,
          ogTitle: row["OG Title"] || row.ogTitle,
          ogDescription: row["OG Description"] || row.ogDescription,
          ogImage: row["OG Image"] || row.ogImage,
          canonicalUrl: row["Canonical URL"] || row.canonicalUrl,
          metaRobots: row["Robots"] || row.metaRobots || "index, follow"
        };

        const oldSlug = row["Old Slug"] || row.oldSlug;
        if (oldSlug) {
          const oldSlugs = product.oldSlugs || [];
          if (!oldSlugs.includes(oldSlug)) {
            product.oldSlugs = [...oldSlugs, oldSlug];
          }
        }

        product.seo = { ...(product.seo || {}), ...seoData };
        await product.save();

        results.success++;
        await invalidateProductCache(product.id);
      } catch (err) {
        results.failed++;
        results.errors.push({ row: row, message: err.message });
      }
    }

    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    res.status(200).json({
      outcome: true,
      message: "Bulk SEO upload completed",
      results
    });
  } catch (error) {
    console.error("Error in bulk SEO upload:", error);
    res.status(500).json({ outcome: false, message: "Internal Server Error" });
  }
};

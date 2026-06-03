const { CategorySql: Category } = require("../models/sql");
const redis = require("../utils/redis.util");

const ALL_CATEGORIES_CACHE = "categories:all";
const ACTIVE_CATEGORIES_CACHE = "categories:active";
const POPULAR_CATEGORIES_CACHE = "categories:popular";
const CATEGORY_CACHE_PREFIX = "category:";

const invalidateCategoryCache = async (categoryId = null) => {
  try {
    const keys = [ALL_CATEGORIES_CACHE, ACTIVE_CATEGORIES_CACHE, POPULAR_CATEGORIES_CACHE];
    if (categoryId) {
      keys.push(`${CATEGORY_CACHE_PREFIX}${categoryId}`);
      
      // Also fetch the category to get its slug and invalidate that cache too
      const category = await Category.findByPk(categoryId, { attributes: ['slug'] });
      if (category && category.slug) {
        keys.push(`category_slug:${category.slug}`);
      }
    }
    await Promise.all(keys.map(key => redis.del(key)));
  } catch (err) {
    console.error("Cache invalidation error:", err);
  }
};

const XLSX = require("xlsx");
const AdmZip = require("adm-zip");

const upload = require("../config/multer.config");
const FrontendEncryptionService = require("../services/frontend-encryption.service");
const fs = require("fs");
const path = require("path");

exports.addCategory = async (req, res) => {
  try {
    let thumbnailPath = null;
    let bannerPath = null;

    if (req.files) {
      if (req.files.thumbnail) {
        thumbnailPath = `/uploads/${req.files.thumbnail[0].filename}`;
      }
      if (req.files.banner) {
        bannerPath = `/uploads/${req.files.banner[0].filename}`;
      }
    }

    let categoryData = {};

    if (req.body.encryptedData && req.body.iv) {
      try {
        const decryptedData = FrontendEncryptionService.decryptFromFrontend(
          req.body.encryptedData,
          req.body.iv
        );
        categoryData = JSON.parse(decryptedData);
      } catch (decryptError) {
        console.error("Decryption error:", decryptError);
        return res.status(400).json({
          data: null,
          outcome: false,
          message: "Failed to decrypt category data: " + decryptError.message
        });
      }
    }
    else if (req.body.data) {
      try {
        categoryData = JSON.parse(req.body.data);
      } catch (parseError) {
        console.error("JSON parse error:", parseError);
        return res.status(400).json({
          data: null,
          outcome: false,
          message: "Invalid JSON data: " + parseError.message
        });
      }
    }
    else {
      categoryData = { ...req.body };
      delete categoryData.thumbnail;
      delete categoryData.banner;
      delete categoryData.encryptedData;
      delete categoryData.iv;
      delete categoryData.data;
    }

    const categoryObj = {
      ...categoryData
    };

    if (thumbnailPath !== null) {
      categoryObj.thumbnail = thumbnailPath;
    } else if (categoryData.thumbnail) {
      categoryObj.thumbnail = categoryData.thumbnail;
    }

    if (bannerPath !== null) {
      categoryObj.banner = bannerPath;
    } else if (categoryData.banner) {
      categoryObj.banner = categoryData.banner;
    }

    const savedCategory = await Category.create(categoryObj);

    // Invalidate cache
    await invalidateCategoryCache();

    res.status(201).json({
      data: null,
      outcome: true,
      message: "Category created successfully"
    });

  } catch (error) {
    console.error("Error adding category:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error creating category: " + error.message
    });
  }
};

exports.getAllCategories = async (req, res) => {
  try {
    const cached = await redis.get(ALL_CATEGORIES_CACHE);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "Categories fetched from cache" });

    const categories = await Category.findAll({ order: [['created_on', 'DESC']] });
    await redis.set(ALL_CATEGORIES_CACHE, categories, 3600);

    res.status(200).json({
      data: categories,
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

// Get only active categories
exports.getActiveCategories = async (req, res) => {
  try {
    const cached = await redis.get(ACTIVE_CATEGORIES_CACHE);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "Active categories fetched from cache" });

    const categories = await Category.findAll({ where: { isActive: true }, order: [['created_on', 'DESC']] });
    await redis.set(ACTIVE_CATEGORIES_CACHE, categories, 3600);

    res.status(200).json({
      data: categories,
      outcome: true,
      message: "Active categories fetched successfully"
    });

  } catch (error) {
    console.error("Error fetching active categories:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching active categories: " + error.message
    });
  }
};

exports.getCategoryById = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate if ID is numeric to prevent DB query casting crash (500)
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({
        data: null,
        outcome: false,
        message: "Invalid category ID format. ID must be a numeric value."
      });
    }

    const cacheKey = `${CATEGORY_CACHE_PREFIX}${id}`;

    const cached = await redis.get(cacheKey);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "Category fetched from cache" });

    const category = await Category.findByPk(id);

    if (!category) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Category not found"
      });
    }

    await redis.set(cacheKey, category, 3600);

    res.status(200).json({
      data: category,
      outcome: true,
      message: "Category fetched successfully"
    });

  } catch (error) {
    console.error("Error fetching category:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching category: " + error.message
    });
  }
};

exports.getCategoryBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const cacheKey = `category_slug:${slug}`;

    const cached = await redis.get(cacheKey);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "Category fetched from cache" });

    const category = await Category.findOne({ where: { slug } });

    if (!category) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Category not found"
      });
    }

    await redis.set(cacheKey, category, 3600);

    res.status(200).json({
      data: category,
      outcome: true,
      message: "Category fetched successfully"
    });

  } catch (error) {
    console.error("Error fetching category by slug:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching category: " + error.message
    });
  }
};

exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate if ID is numeric to prevent DB query casting crash (500)
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({
        data: null,
        outcome: false,
        message: "Invalid category ID format. ID must be a numeric value."
      });
    }

    // 1. Parse Body Data First to get fields like deleteThumbnails
    let parsedBodyData = {};
    if (req.body.encryptedData && req.body.iv) {
      try {
        const decryptedData = FrontendEncryptionService.decryptFromFrontend(
          req.body.encryptedData,
          req.body.iv
        );
        parsedBodyData = JSON.parse(decryptedData);
      } catch (decryptError) {
        console.error("Decryption error:", decryptError);
        return res.status(400).json({
          data: null,
          outcome: false,
          message: "Failed to decrypt category data: " + decryptError.message
        });
      }
    }
    else if (req.body.data) {
      try {
        parsedBodyData = JSON.parse(req.body.data);
      } catch (parseError) {
        console.error("JSON parse error:", parseError);
        return res.status(400).json({
          data: null,
          outcome: false,
          message: "Invalid JSON data: " + parseError.message
        });
      }
    }
    else {
      // Create a copy of req.body without special fields
      const { thumbnail, banner, encryptedData, iv, data, ...otherData } = req.body;
      parsedBodyData = { ...otherData };
    }

    // 2. Get Existing Category
    const existingCategory = await Category.findByPk(id);
    if (!existingCategory) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Category not found"
      });
    }

    // 3. Prepare Update Data
    let updateData = { ...parsedBodyData };

    // 4. Handle Thumbnail
    if (req.files && req.files.thumbnail) {
      // Delete old thumbnail if exists
      if (existingCategory.thumbnail) {
        try {
          const filename = path.basename(existingCategory.thumbnail);
          const oldFilePath = path.join(__dirname, '../../category-upload', filename);
          if (fs.existsSync(oldFilePath)) {
            fs.unlinkSync(oldFilePath);
          }
        } catch (e) {
          console.error("Error deleting old thumbnail:", e);
        }
      }
      updateData.thumbnail = `/uploads/${req.files.thumbnail[0].filename}`;
    } else {
      if (parsedBodyData.thumbnail !== undefined) {
        updateData.thumbnail = parsedBodyData.thumbnail;
      }
    }

    // 5. Handle Banner
    if (req.files && req.files.banner) {
      if (existingCategory.banner) {
        try {
          const filename = path.basename(existingCategory.banner);
          const oldFilePath = path.join(__dirname, '../../category-upload', filename);
          if (fs.existsSync(oldFilePath)) {
            fs.unlinkSync(oldFilePath);
          }
        } catch (e) {
          console.error("Error deleting old banner:", e);
        }
      }
      updateData.banner = `/uploads/${req.files.banner[0].filename}`;
    } else {
      if (parsedBodyData.banner !== undefined) {
        updateData.banner = parsedBodyData.banner;
      }
    }

    delete updateData.deleteThumbnails;
    delete updateData.encryptedData;
    delete updateData.iv;
    delete updateData.data;

    await Category.update(updateData, { where: { id } });
    const updatedCategory = await Category.findByPk(id);

    if (!updatedCategory) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Category not found"
      });
    }

    // Invalidate cache
    await invalidateCategoryCache(id);

    res.status(200).json({
      data: updatedCategory,
      outcome: true,
      message: "Category updated successfully"
    });

  } catch (error) {
    console.error("Error updating category:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error updating category: " + error.message
    });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate if ID is numeric to prevent DB query casting crash (500)
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({
        data: null,
        outcome: false,
        message: "Invalid category ID format. ID must be a numeric value."
      });
    }

    // First, get the category to delete associated image files
    const categoryToDelete = await Category.findByPk(id);

    if (!categoryToDelete) {
      return res.status(404).json({
        data: null,
        outcome: false,
        message: "Category not found"
      });
    }

    // Delete associated image files
    // Delete thumbnail if it exists
    if (categoryToDelete.thumbnail) {
      const actualThumbnailPath = categoryToDelete.thumbnail.replace('/uploads/', '../../category-upload/');
      const thumbnailPath = path.join(__dirname, actualThumbnailPath);
      if (fs.existsSync(thumbnailPath)) {
        fs.unlinkSync(thumbnailPath);
      }
    }

    // Delete banner if it exists
    if (categoryToDelete.banner) {
      const actualBannerPath = categoryToDelete.banner.replace('/uploads/', '../../category-upload/');
      const bannerPath = path.join(__dirname, actualBannerPath);
      if (fs.existsSync(bannerPath)) {
        fs.unlinkSync(bannerPath);
      }
    }

    // Now delete the category from the database
    await Category.destroy({ where: { id } });

    // Invalidate cache
    await invalidateCategoryCache(id);

    res.status(200).json({
      data: null,
      outcome: true,
      message: "Category deleted successfully"
    });

  } catch (error) {
    console.error("Error deleting category:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error deleting category: " + error.message
    });
  }
};

// Get only popular categories
exports.getPopularCategories = async (req, res) => {
  try {
    const cached = await redis.get(POPULAR_CATEGORIES_CACHE);
    if (cached) return res.status(200).json({ data: cached, outcome: true, message: "Popular categories fetched from cache" });

    const categories = await Category.findAll({
      where: {
        isPopular: true,
        isActive: true
      },
      limit: 8,
      order: [['created_on', 'DESC']]
    });

    await redis.set(POPULAR_CATEGORIES_CACHE, categories, 3600);

    res.status(200).json({
      data: categories,
      outcome: true,
      message: "Popular categories fetched successfully"
    });

  } catch (error) {
    console.error("Error fetching popular categories:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching popular categories: " + error.message
    });
  }
};

exports.bulkUploadCategories = async (req, res) => {
  try {
    const excelFile = req.files && req.files['file'] ? req.files['file'][0] : null;
    const zipFile = req.files && req.files['zip'] ? req.files['zip'][0] : null;

    if (!excelFile) {
      return res.status(400).json({
        data: null,
        outcome: false,
        message: "No Excel/CSV file uploaded"
      });
    }

    const workbook = XLSX.readFile(excelFile.path);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet);

    if (data.length === 0) {
      if (fs.existsSync(excelFile.path)) fs.unlinkSync(excelFile.path);
      if (zipFile && fs.existsSync(zipFile.path)) fs.unlinkSync(zipFile.path);
      return res.status(400).json({
        data: null,
        outcome: false,
        message: "Excel file is empty"
      });
    }

    let zipEntries = [];
    let zip = null;
    if (zipFile) {
      zip = new AdmZip(zipFile.path);
      zipEntries = zip.getEntries();
    }

    const results = {
      success: 0,
      errors: []
    };

    const targetDir = path.join(__dirname, '../../category-upload');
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
      console.log(`[Category Bulk Upload] Starting up-front ZIP extraction of all entries...`);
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
            
            const publicPath = `/uploads/${uniqueName}`;
            const fullKey = normalizeZipKey(entry.entryName);
            const baseKey = normalizeBaseZipKey(entry.entryName);
            const noExtKey = normalizeNoExtZipKey(entry.entryName);

            if (fullKey) extractedFilesMap[fullKey] = publicPath;
            if (baseKey) extractedFilesMap[baseKey] = publicPath;
            if (noExtKey) extractedFilesMap[noExtKey] = publicPath;
          }
        } catch (err) {
          console.error(`[Category Bulk Upload] Failed to extract ZIP entry '${entry.entryName}':`, err);
        }
      });
      console.log(`[Category Bulk Upload] Finished extracting all ZIP entries. Total items mapped: ${Object.keys(extractedFilesMap).length}`);
    }

    for (let i = 0; i < data.length; i++) {
      const itemRaw = data[i];
      try {
        // Normalize keys: lowercase, trim, and strip spaces/underscores/dashes
        const item = Object.keys(itemRaw).reduce((acc, key) => {
          const k = key.toLowerCase().trim().replace(/[\s_-]+/g, '');
          acc[k] = itemRaw[key];
          return acc;
        }, {});

        // Robust fallback key matching for Category Name
        let categoryName = item.categoryname || item.name || item.title;
        if (!categoryName) {
          const matchedKey = Object.keys(itemRaw).find(k => {
            const norm = k.toLowerCase().trim().replace(/[\s_-]+/g, '');
            return norm.includes('categoryname') || norm.includes('category') || norm === 'name' || norm === 'title';
          });
          if (matchedKey) categoryName = itemRaw[matchedKey];
        }

        if (!categoryName) {
          results.errors.push(`Row ${i + 2}: Category Name is required`);
          continue;
        }

        // Robust fallback key matching for Slug
        let slug = item.slug;
        if (!slug) {
          const matchedSlugKey = Object.keys(itemRaw).find(k => {
            const norm = k.toLowerCase().trim().replace(/[\s_-]+/g, '');
            return norm === 'slug' || norm === 'categoryslug';
          });
          if (matchedSlugKey) slug = itemRaw[matchedSlugKey];
        }

        if (!slug) {
          slug = categoryName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');
        }

        const existingCategory = await Category.findOne({ where: { slug } });
        if (existingCategory) {
          results.errors.push(`Row ${i + 2}: Slug '${slug}' already exists`);
          continue;
        }

        const findZipEntryPath = (filename) => {
          if (!filename) return null;
          let cleanName = String(filename).trim();
          try {
            cleanName = decodeURIComponent(cleanName);
          } catch (e) {}

          const fullKey = normalizeZipKey(cleanName);
          const baseKey = normalizeBaseZipKey(cleanName);
          const noExtKey = normalizeNoExtZipKey(cleanName);

          return extractedFilesMap[fullKey] || extractedFilesMap[baseKey] || extractedFilesMap[noExtKey] || null;
        };

        let thumbnailPath = null;
        let bannerPath = null;

        const thumbnailFile = item.thumbnail || item.thumbnailurl || item.thumbnailimage;
        const bannerFile = item.banner || item.bannerurl || item.bannerimage;

        if (thumbnailFile) {
          thumbnailPath = findZipEntryPath(thumbnailFile);
          if (thumbnailPath) {
            console.log(`[Category Bulk Upload] Found thumbnail in pre-extracted ZIP: '${thumbnailFile}' -> '${thumbnailPath}'`);
          } else {
            console.warn(`[Category Bulk Upload] Thumbnail file '${thumbnailFile}' not found in pre-extracted ZIP, using fallback`);
            let cleanThumb = String(thumbnailFile).trim().replace(/\\/g, '/');
            if (cleanThumb.startsWith('/') || cleanThumb.startsWith('http://') || cleanThumb.startsWith('https://')) {
              thumbnailPath = cleanThumb;
            } else {
              try {
                const files = fs.readdirSync(targetDir);
                const thumbLower = cleanThumb.toLowerCase();
                const matchedFile = files.find(f => {
                  const fLower = f.toLowerCase();
                  const fBase = path.basename(f, path.extname(f)).toLowerCase();
                  return fLower === thumbLower || fBase === thumbLower || fLower.includes(thumbLower) || thumbLower.includes(fBase);
                });
                if (matchedFile) {
                  thumbnailPath = `/uploads/${matchedFile}`;
                } else {
                  const hasExt = path.extname(cleanThumb) !== '';
                  thumbnailPath = `/uploads/${cleanThumb}${hasExt ? '' : '.jpg'}`;
                }
              } catch (e) {
                const hasExt = path.extname(cleanThumb) !== '';
                thumbnailPath = `/uploads/${cleanThumb}${hasExt ? '' : '.jpg'}`;
              }
            }
          }
        }

        if (bannerFile) {
          bannerPath = findZipEntryPath(bannerFile);
          if (bannerPath) {
            console.log(`[Category Bulk Upload] Found banner in pre-extracted ZIP: '${bannerFile}' -> '${bannerPath}'`);
          } else {
            console.warn(`[Category Bulk Upload] Banner file '${bannerFile}' not found in pre-extracted ZIP, using fallback`);
            let cleanBanner = String(bannerFile).trim().replace(/\\/g, '/');
            if (cleanBanner.startsWith('/') || cleanBanner.startsWith('http://') || cleanBanner.startsWith('https://')) {
              bannerPath = cleanBanner;
            } else {
              try {
                const files = fs.readdirSync(targetDir);
                const bannerLower = cleanBanner.toLowerCase();
                const matchedFile = files.find(f => {
                  const fLower = f.toLowerCase();
                  const fBase = path.basename(f, path.extname(f)).toLowerCase();
                  return fLower === bannerLower || fBase === bannerLower || fLower.includes(bannerLower) || bannerLower.includes(fBase);
                });
                if (matchedFile) {
                  bannerPath = `/uploads/${matchedFile}`;
                } else {
                  const hasExt = path.extname(cleanBanner) !== '';
                  bannerPath = `/uploads/${cleanBanner}${hasExt ? '' : '.jpg'}`;
                }
              } catch (e) {
                const hasExt = path.extname(cleanBanner) !== '';
                bannerPath = `/uploads/${cleanBanner}${hasExt ? '' : '.jpg'}`;
              }
            }
          }
        }

        const categoryObj = {
          categoryName: categoryName,
          slug: slug,
          shortDesc: item.shortdesc || item.shortdescription || "",
          longDesc: item.longdesc || item.longdescription || "",
          thumbnail: thumbnailPath,
          banner: bannerPath,
          isActive: item.isactive === undefined ? true : (String(item.isactive).toLowerCase() === 'true' || item.isactive === true || item.isactive === 1),
          isFeatured: item.isfeatured === undefined ? false : (String(item.isfeatured).toLowerCase() === 'true' || item.isfeatured === true || item.isfeatured === 1),
          isPopular: item.ispopular === undefined ? false : (String(item.ispopular).toLowerCase() === 'true' || item.ispopular === true || item.ispopular === 1),
        };

        await Category.create(categoryObj);
        results.success++;
      } catch (err) {
        results.errors.push(`Row ${i + 2}: ${err.message}`);
      }
    }

    // Clean up
    if (fs.existsSync(excelFile.path)) fs.unlinkSync(excelFile.path);
    if (zipFile && fs.existsSync(zipFile.path)) fs.unlinkSync(zipFile.path);

    // Invalidate all category caches since many records were added
    await invalidateCategoryCache();

    res.status(200).json({
      data: results,
      outcome: true,
      message: `Processed ${data.length} rows. Success: ${results.success}, Errors: ${results.errors.length}`
    });

  } catch (error) {
    console.error("Bulk upload error:", error);
    // Cleanup if possible
    try {
      if (req.files) {
        if (req.files['file'] && fs.existsSync(req.files['file'][0].path)) fs.unlinkSync(req.files['file'][0].path);
        if (req.files['zip'] && fs.existsSync(req.files['zip'][0].path)) fs.unlinkSync(req.files['zip'][0].path);
      }
    } catch (e) { }
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error processing bulk upload: " + error.message
    });
  }
};

exports.bulkUploadCategorySEO = async (req, res) => {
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
        const identifier = row.Slug || row.slug || row.Category || row.category || row["Category Name"] || row.categoryName;
        if (!identifier) throw new Error("Missing Category Name or Slug for identification");

        const Sequelize = require("sequelize");
        const { Op } = Sequelize;

        const category = await Category.findOne({
          where: {
            [Op.or]: [
              { categoryName: identifier },
              { slug: identifier }
            ]
          }
        });

        if (!category) throw new Error("Category not found");

        const seoFields = {
          metaTitle: row["Meta Title"] || row.metaTitle,
          metaDescription: row["Meta Description"] || row.metaDescription,
          metaKeywords: row["Meta Keywords"] || row.metaKeywords,
          ogTitle: row["OG Title"] || row.ogTitle,
          ogDescription: row["OG Description"] || row.ogDescription,
          ogImage: row["OG Image"] || row.ogImage,
          canonicalUrl: row["Canonical URL"] || row.canonicalUrl,
          metaRobots: row["Robots"] || row.metaRobots || "index, follow"
        };

        // Store SEO fields inside the seo JSONB property
        category.seo = { ...(category.seo || {}), ...seoFields };

        await category.save();
        await invalidateCategoryCache(category.id);

        results.success++;
      } catch (err) {
        results.failed++;
        results.errors.push({ row: row, message: err.message });
      }
    }

    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    res.status(200).json({
      outcome: true,
      message: "Category Bulk SEO upload completed",
      results
    });
  } catch (error) {
    console.error("Error in category bulk SEO upload:", error);
    res.status(500).json({ outcome: false, message: "Internal Server Error" });
  }
};

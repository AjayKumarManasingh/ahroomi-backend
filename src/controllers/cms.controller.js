const { CmsSql: CMS } = require("../models/sql");
const redis = require("../utils/redis.util");

const CMS_ALL_CACHE = "cms:all";
const CMS_PREFIX = "cms:slug:";

const invalidateCMSCache = async (slug = null) => {
  const keys = [CMS_ALL_CACHE];
  if (slug) keys.push(`${CMS_PREFIX}${slug}`);
  await Promise.all(keys.map(key => redis.del(key)));
};

const FrontendEncryptionService = require("../services/frontend-encryption.service");

// Create or Update CMS entry
exports.upsertCMS = async (req, res) => {
  try {
    let data = {};

    // 1. Decrypt or Parse Body
    if (req.body.encryptedData && req.body.iv) {
      try {
        const decryptedData = FrontendEncryptionService.decryptFromFrontend(
          req.body.encryptedData,
          req.body.iv
        );
        data = JSON.parse(decryptedData);
      } catch (decryptError) {
        return res.status(400).json({
          outcome: false,
          message: "Failed to decrypt data: " + decryptError.message,
        });
      }
    } else if (req.body.data) {
      data = typeof req.body.data === "string" ? JSON.parse(req.body.data) : req.body.data;
    } else {
      data = req.body;
    }

    const { slug, title, type, content, seo, isActive } = data;

    if (!slug || !title) {
      return res.status(400).json({
        outcome: false,
        message: "Slug and Title are required",
      });
    }

    // 3. Upsert using Sequelize
    let updatedCMS = await CMS.findOne({ where: { slug } });
    if (updatedCMS) {
      await updatedCMS.update({ title, type, content, seo, isActive });
    } else {
      updatedCMS = await CMS.create({ slug, title, type, content, seo, isActive });
    }

    // Invalidate cache
    await invalidateCMSCache(slug);

    res.status(200).json({
      outcome: true,
      message: "CMS saved successfully",
      data: updatedCMS,
    });

  } catch (error) {
    console.error("Error saving CMS:", error);
    res.status(500).json({
      outcome: false,
      message: "Error saving CMS: " + error.message,
    });
  }
};

// Get all CMS entries
exports.getAllCMS = async (req, res) => {
  try {
    const cached = await redis.get(CMS_ALL_CACHE);
    if (cached) return res.status(200).json({ outcome: true, data: cached });

    const cmsList = await CMS.findAll({ order: [['created_on', 'DESC']] });
    await redis.set(CMS_ALL_CACHE, cmsList, 3600);

    res.status(200).json({
      outcome: true,
      data: cmsList,
    });

  } catch (error) {
    res.status(500).json({
      outcome: false,
      message: "Error fetching CMS list: " + error.message,
    });
  }
};

// Get CMS entry by slug
exports.getCMSBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const cacheKey = `${CMS_PREFIX}${slug}`;

    const cached = await redis.get(cacheKey);
    if (cached) return res.status(200).json({ outcome: true, data: cached });

    const cmsEntry = await CMS.findOne({ where: { slug } });

    if (!cmsEntry) {
      return res.status(200).json({
        outcome: true,
        data: null,
        message: "CMS entry not found",
      });
    }

    await redis.set(cacheKey, cmsEntry, 3600);

    res.status(200).json({
      outcome: true,
      data: cmsEntry,
    });

  } catch (error) {
    res.status(500).json({
      outcome: false,
      message: "Error fetching CMS entry: " + error.message,
    });
  }
};

// Delete CMS entry
exports.deleteCMS = async (req, res) => {
  try {
    const { id } = req.params;
    const cmsEntry = await CMS.findByPk(id);
    if (cmsEntry) {
      await CMS.destroy({ where: { id } });
      await invalidateCMSCache(cmsEntry.slug);
    }

    res.status(200).json({
      outcome: true,
      message: "CMS entry deleted successfully",
    });

  } catch (error) {
    res.status(500).json({
      outcome: false,
      message: "Error deleting CMS entry: " + error.message,
    });
  }
};

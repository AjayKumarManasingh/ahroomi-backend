const { BannerSql: Banner } = require("../models/sql");
const redis = require("../utils/redis.util");
const fs = require('fs');
const path = require('path');

const CACHE_KEY = "banners:all";

// Create Banner
exports.createBanner = async (req, res) => {
    try {
        const bannerData = { ...req.body };

        if (req.files) {
            if (req.files.desktopImage && req.files.desktopImage[0]) {
                bannerData.desktopImage = req.files.desktopImage[0].filename || req.files.desktopImage[0].path;
            }
            if (req.files.mobileImage && req.files.mobileImage[0]) {
                bannerData.mobileImage = req.files.mobileImage[0].filename || req.files.mobileImage[0].path;
            }
        }

        const savedBanner = await Banner.create(bannerData);
        
        // Invalidate cache
        await redis.del(CACHE_KEY);
        
        res.status(201).json({ data: savedBanner, outcome: true, message: "Banner created successfully" });

    } catch (error) {
        res.status(500).json({ data: null, outcome: false, message: "Error creating banner: " + error.message });
    }
};

// Get All Banners
exports.getBanners = async (req, res) => {
    try {
        // Try to get from cache first
        const cachedBanners = await redis.get(CACHE_KEY);
        if (cachedBanners) {
            console.log("Serving banners from cache");
            return res.status(200).json({ data: cachedBanners, outcome: true, message: "Banners fetched from cache" });
        }

        // If not in cache, fetch from DB
        const banners = await Banner.findAll({ order: [['position', 'ASC']] });
        
        // Save to cache for 1 hour
        await redis.set(CACHE_KEY, banners, 3600);
        
        res.status(200).json({ data: banners, outcome: true, message: "Banners fetched successfully" });
    } catch (error) {
        res.status(500).json({ data: null, outcome: false, message: "Error fetching banners: " + error.message });
    }
};

// Update Banner
exports.updateBanner = async (req, res) => {
    try {
        const { id } = req.params;
        const updateData = { ...req.body };

        if (req.files) {
            if (req.files.desktopImage && req.files.desktopImage[0]) {
                updateData.desktopImage = req.files.desktopImage[0].filename || req.files.desktopImage[0].path;
            }
            if (req.files.mobileImage && req.files.mobileImage[0]) {
                updateData.mobileImage = req.files.mobileImage[0].filename || req.files.mobileImage[0].path;
            }
        }

        await Banner.update(updateData, { where: { id } });
        const updatedBanner = await Banner.findByPk(id);

        if (!updatedBanner) {
            return res.status(404).json({ data: null, outcome: false, message: "Banner not found" });
        }

        // Invalidate cache
        await redis.del(CACHE_KEY);

        res.status(200).json({ data: updatedBanner, outcome: true, message: "Banner updated successfully" });

    } catch (error) {
        res.status(500).json({ data: null, outcome: false, message: "Error updating banner: " + error.message });
    }
};

// Delete Banner
exports.deleteBanner = async (req, res) => {
    try {
        const { id } = req.params;
        const deletedCount = await Banner.destroy({ where: { id } });
        if (deletedCount === 0) {
            return res.status(404).json({ data: null, outcome: false, message: "Banner not found" });
        }

        // Invalidate cache
        await redis.del(CACHE_KEY);

        res.status(200).json({ data: null, outcome: true, message: "Banner deleted successfully" });

    } catch (error) {
        res.status(500).json({ data: null, outcome: false, message: "Error deleting banner: " + error.message });
    }
};

// Toggle Banner Status
exports.toggleBannerStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;
        
        await Banner.update({ isActive }, { where: { id } });
        const banner = await Banner.findByPk(id);

        if (!banner) return res.status(404).json({ data: null, outcome: false, message: "Banner not found" });

        // Invalidate cache
        await redis.del(CACHE_KEY);

        return res.status(200).json({ data: banner, outcome: true, message: "Banner status updated" });

    } catch (error) {
        return res.status(500).json({ data: null, outcome: false, message: "Error updating status: " + error.message });
    }
};

// Delete Banner Image
exports.deleteBannerImage = async (req, res) => {
    try {
        const { id } = req.params;
        const { type } = req.body; // 'desktopImage' or 'mobileImage'

        if (!['desktopImage', 'mobileImage'].includes(type)) {
            return res.status(400).json({ message: "Invalid image type" });
        }

        const banner = await Banner.findByPk(id);
        if (!banner) return res.status(404).json({ data: null, outcome: false, message: "Banner not found" });

        const filename = banner[type];
        if (filename) {
            // Check if it's a file path and not a URL
            if (!filename.startsWith('http')) {
                const filePath = path.join(__dirname, "../../banner-upload", filename);
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            }

            const updatedFields = {};
            updatedFields[type] = "";
            await Banner.update(updatedFields, { where: { id } });
            
            // Invalidate cache
            await redis.del(CACHE_KEY);
        }

        const updatedBanner = await Banner.findByPk(id);

        return res.status(200).json({ data: updatedBanner, outcome: true, message: "Image deleted successfully" });
    } catch (error) {
        return res.status(500).json({ data: null, outcome: false, message: "Error deleting image: " + error.message });
    }
};

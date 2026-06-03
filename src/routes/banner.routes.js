const express = require("express");
const router = express.Router();
const bannerController = require("../controllers/banner.controller");

const upload = require("../config/multer.config");

router.post("/", upload.fields([
    { name: 'desktopImage', maxCount: 1 },
    { name: 'mobileImage', maxCount: 1 }
]), bannerController.createBanner);
router.get("/", bannerController.getBanners);
router.put("/:id", upload.fields([
    { name: 'desktopImage', maxCount: 1 },
    { name: 'mobileImage', maxCount: 1 }
]), bannerController.updateBanner);
router.delete("/:id", bannerController.deleteBanner);
router.patch("/:id/status", bannerController.toggleBannerStatus);
router.post("/:id/image/delete", bannerController.deleteBannerImage);

module.exports = router;

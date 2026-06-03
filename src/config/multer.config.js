const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Create directories for both category and product uploads
const categoryUploadDir = path.join(__dirname, "../../category-upload");
const productUploadDir = path.join(__dirname, "../../product-upload");
const reviewUploadDir = path.join(__dirname, "../../reviews-upload");
const bannerUploadDir = path.join(__dirname, "../../banner-upload");
const cmsUploadDir = path.join(__dirname, "../../cms-upload");

if (!fs.existsSync(categoryUploadDir)) {
  fs.mkdirSync(categoryUploadDir, { recursive: true });
}
if (!fs.existsSync(productUploadDir)) {
  fs.mkdirSync(productUploadDir, { recursive: true });
}
if (!fs.existsSync(reviewUploadDir)) {
  fs.mkdirSync(reviewUploadDir, { recursive: true });
}
if (!fs.existsSync(bannerUploadDir)) {
  fs.mkdirSync(bannerUploadDir, { recursive: true });
}
if (!fs.existsSync(cmsUploadDir)) {
  fs.mkdirSync(cmsUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Determine which directory to use based on the route or field name
    if (req.originalUrl && req.originalUrl.includes('/product/')) {
      cb(null, productUploadDir);
    } else if (req.originalUrl && req.originalUrl.includes('/reviews/')) {
      cb(null, reviewUploadDir);
    } else if (req.originalUrl && req.originalUrl.includes('/banners')) {
      cb(null, bannerUploadDir);
    } else if (req.originalUrl && req.originalUrl.includes('/cms')) {
      cb(null, cmsUploadDir);
    } else {
      cb(null, categoryUploadDir);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadValidator = require("../validators/upload.validator");

const fileFilter = (req, file, cb) => {
  // Use the validator for images
  if (file.mimetype.startsWith("image/")) {
    uploadValidator.validateFile(file, cb);
  } else if (
    file.mimetype === 'text/csv' ||
    file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    file.mimetype === 'application/vnd.ms-excel' ||
    file.mimetype === 'application/zip' ||
    file.mimetype === 'application/x-zip-compressed' ||
    (file.originalname && (
      file.originalname.toLowerCase().endsWith('.zip') ||
      file.originalname.toLowerCase().endsWith('.xlsx') ||
      file.originalname.toLowerCase().endsWith('.xls') ||
      file.originalname.toLowerCase().endsWith('.csv')
    ))
  ) {
    // Keep CSV/Excel/ZIP support for bulk upload
    cb(null, true);
  } else {
    cb(new Error("Only image, CSV, Excel, and ZIP files are allowed!"), false);
  }
};


const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: uploadValidator.configs.limits
});

module.exports = upload;
const errorMiddleware = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || (res.statusCode === 200 ? 500 : res.statusCode);

  // Handle Multer Errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
  }

  // Handle custom validation errors (from upload.validator.js)
  if (err.message && (err.message.includes('Images Only') || err.message.includes('Max size') || err.message.includes('allowed'))) {
    statusCode = 400;
  }

  res.status(statusCode).json({
    data: null,
    outcome: false,
    message: err.message || "Internal Server Error",
    stack: process.env.NODE_ENV === 'production' ? null : err.stack,
  });
};

module.exports = errorMiddleware;
const path = require("path");

const allowedFileTypes = /jpeg|jpg|png|webp/;
const maxFileSize = 500 * 1024 * 1024; // 500MB

const fs = require('fs');

exports.validateFile = (file, cb) => {
    // Prevent double extension attacks
    const fileParts = file.originalname.split('.');
    if (fileParts.length > 2) {
        return cb(new Error("Error: Double extensions are not allowed."));
    }

    // Check extension
    const extname = allowedFileTypes.test(path.extname(file.originalname).toLowerCase());
    // Check mime type
    const mimetype = allowedFileTypes.test(file.mimetype);

    if (mimetype && extname) {
        return cb(null, true);
    } else {
        cb(new Error("Error: Images Only! Allowed: jpeg, jpg, png, webp. Max size: 500MB."));
    }
};

exports.validateImageSignature = (filePath) => {
    return new Promise((resolve, reject) => {
        const stream = fs.createReadStream(filePath, { start: 0, end: 11 }); // Read first 12 bytes
        let buffer = Buffer.alloc(0);

        stream.on('data', (chunk) => {
            buffer = Buffer.concat([buffer, chunk]);
        });

        stream.on('end', () => {
            stream.close();
            if (buffer.length < 4) {
                return resolve(false);
            }

            // Check Magic Numbers
            const hex = buffer.toString('hex').toUpperCase();

            // JPEG: FF D8 FF
            if (hex.startsWith('FFD8FF')) return resolve(true);

            // PNG: 89 50 4E 47 0D 0A 1A 0A
            if (hex.startsWith('89504E470D0A1A0A')) return resolve(true);

            // WEBP: RIFF .... WEBP (RIFF is 52 49 46 46, Offset 8 is WEBP: 57 45 42 50)
            if (hex.startsWith('52494646') && hex.slice(16, 24) === '57454250') return resolve(true);

            return resolve(false);
        });

        stream.on('error', (err) => {
            reject(err);
        });
    });
};

exports.configs = {
    limits: { fileSize: maxFileSize },
    allowedFileTypes
};

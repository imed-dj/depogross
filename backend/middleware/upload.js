const multer = require('multer');
const path = require('path');
const os = require('os');
const fs = require('fs');

// Determine if running from pkg snapshot or not
const isSnapshot = __dirname.includes('snapshot');

// Define upload directory (overrideable via env)
const uploadDir = process.env.UPLOAD_DIR || (
    isSnapshot
        ? path.join(os.homedir(), 'AppData', 'Roaming', 'Dominosoft', 'uploads')
        : path.join(__dirname, '../uploads')
);

// Ensure the upload directory exists
fs.mkdirSync(uploadDir, { recursive: true });

console.log('📁 UPLOAD CONFIG:');
console.log('Upload Directory:', uploadDir);
console.log('Directory exists:', fs.existsSync(uploadDir));

// Configure multer storage
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        console.log('📁 Saving file to:', uploadDir);
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const filename = Date.now() + path.extname(file.originalname);
        console.log('📄 Generated filename:', filename);
        cb(null, filename);
    },
});

const upload = multer({ storage });

module.exports = upload;
module.exports.uploadDir = uploadDir;
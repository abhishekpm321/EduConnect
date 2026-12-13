
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Upload directory
const uploadDirectory = path.join(
  process.cwd(),
  "uploads",
  "syllabuses"
);

// Create directory if it does not exist
if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, {
    recursive: true
  });
}

// Storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const uniqueName =
      `syllabus-${Date.now()}-${Math.round(
        Math.random() * 1e9
      )}${path.extname(file.originalname).toLowerCase()}`;

    cb(null, uniqueName);
  }
});

// Only allow PDF files
const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();

  const isPdf =
    file.mimetype === "application/pdf" &&
    extension === ".pdf";

  if (isPdf) {
    return cb(null, true);
  }

  cb(new Error("Only PDF syllabus files are allowed."));
};

// Configure Multer
const syllabusUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024
  }
});

// IMPORTANT: Export the Multer instance directly
module.exports = syllabusUpload;

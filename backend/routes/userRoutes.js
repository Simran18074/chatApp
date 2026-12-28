const express = require("express");
const router = express.Router();
const {
  getAllUsers,
  updateSettings,
  getCurrentUser,
} = require("../controllers/userController");
const multer = require("multer");
const path = require("path");
const protect = require("../middleware/authMiddleware"); // ✅ must be a function

// Multer setup for avatar upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) =>
    cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage });

// Routes
router.get("/", getAllUsers); // Get all users
router.get("/me", protect, getCurrentUser); // Get current logged-in user
router.put("/settings", protect, upload.single("avatar"), updateSettings); // Update settings

module.exports = router;

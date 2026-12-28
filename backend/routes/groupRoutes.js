const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const {
  createGroup,
  getGroups,
  addParticipant,
  removeParticipant,
  getGroupDetails,
  updateGroupIcon,
  renameGroup,
} = require("../controllers/groupController");

// Multer setup for group icon upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) =>
    cb(null, "group-" + Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage });

// Create new group
router.post("/", createGroup);

// Get user's groups
router.get("/", getGroups);

// Get group details
router.get("/:groupId", getGroupDetails);

// Update group icon
router.put("/:groupId/icon", upload.single("groupIcon"), updateGroupIcon);

// Rename group
router.put("/:groupId/rename", renameGroup);

// Add participant to group
router.post("/:groupId/participants", addParticipant);

// Remove participant from group
router.delete("/:groupId/participants/:userId", removeParticipant);

module.exports = router;

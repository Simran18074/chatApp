const express = require("express");
const router = express.Router();
const {
  requestSignup,
  requestLogin,
  verifyOtp,
  setName,
} = require("../controllers/authController");
const protect = require("../middleware/authMiddleware"); // JWT middleware

// Routes
router.post("/signup", requestSignup);
router.post("/login", requestLogin);
router.post("/verify-otp", verifyOtp);
router.post("/set-name", setName);

// ✅ Get current logged-in user
router.get("/me", protect, async (req, res) => {
  try {
    const user = await require("../models/User")
      .findById(req.user._id)
      .select("name email avatar status theme notifications lastSeenVisible");
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;

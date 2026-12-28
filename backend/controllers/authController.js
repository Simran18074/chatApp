const OtpToken = require("../models/OtpToken");
const sendOtpEmail = require("../utils/sendEmail");
const User = require("../models/User");
const jwt = require("jsonwebtoken");

const createToken = (user) => {
  console.log("✅ Creating JWT token for user:", user.email);
  return jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

const sendTokenAsCookie = (res, token) => {
  console.log("✅ Sending token as cookie");
  res.cookie("token", token, {
    httpOnly: true,
    secure: true, // Local mei false kar lena
    sameSite: "None",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
};

const generateOtp = () => {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  console.log("🔑 Generated OTP:", otp);
  return otp;
};

// ✅ Reusable function for sending OTP via email
const requestOtp = async (email, res) => {
  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  try {
    console.log(`📩 Saving OTP for ${email}, Expires At: ${expiresAt}`);
    await OtpToken.findOneAndUpdate(
      { email },
      { otp, expiresAt },
      { upsert: true }
    );

    console.log(`📧 Sending OTP email to ${email}`);
    await sendOtpEmail(email, otp);

    console.log("✅ OTP sent successfully!");
    res.status(200).json({ success: true, message: "OTP sent to email" });
  } catch (err) {
    console.error("❌ OTP request error:", err);
    res.status(500).json({ success: false, message: "Failed to send OTP" });
  }
};

// ✅ Signup — sends OTP (only if new user)
exports.requestSignup = async (req, res) => {
  const { email } = req.body;
  console.log("🔔 Signup OTP request for:", email);

  if (!email) return res.status(400).json({ message: "Email is required" });

  try {
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      console.log("⚠️ User already exists, redirect to login:", email);
      return res.status(409).json({
        success: false,
        alreadyExists: true,
        message: "User already exists. Please login instead.",
      });
    }

    // Otherwise → send OTP for signup
    await requestOtp(email, res);
  } catch (err) {
    console.error("❌ Signup request error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Login — checks for existing user and sends OTP
exports.requestLogin = async (req, res) => {
  const { email } = req.body;
  console.log("🔔 Login OTP request for:", email);

  if (!email) return res.status(400).json({ message: "Email is required" });

  try {
    const user = await User.findOne({ email });

    if (!user) {
      console.log("⚠️ User not found, redirecting to signup:", email);
      return res.status(200).json({
        success: true,
        userFound: false,
        message: "User not found. Redirecting to sign up...",
      });
    }

    console.log("✅ User found, sending OTP...");
    await requestOtp(email, res);
  } catch (err) {
    console.error("❌ Login OTP error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ OTP verification for signup/login
exports.verifyOtp = async (req, res) => {
  const { email, otp } = req.body;
  console.log("🔍 Verifying OTP for:", email, " | OTP entered:", otp);

  if (!email || !otp) {
    return res
      .status(400)
      .json({ success: false, message: "Email and OTP are required" });
  }

  try {
    const record = await OtpToken.findOne({ email, otp });
    console.log("DB Record Found:", record);

    if (!record) {
      console.log("❌ Invalid OTP entered");
      return res.status(400).json({ success: false, message: "Invalid OTP" });
    }
    if (record.expiresAt < new Date()) {
      console.log("⏰ OTP expired for:", email);
      return res.status(400).json({ success: false, message: "OTP expired" });
    }

    console.log("✅ OTP verified, deleting OTP record...");
    await OtpToken.deleteOne({ email });

    let user = await User.findOne({ email });
    if (!user) {
      console.log("🆕 Creating new user with email:", email);
      user = await User.create({ email }); // name will be set later
    } else {
      console.log("👤 Existing user found:", user.email);
    }

    const token = createToken(user);
    sendTokenAsCookie(res, token);

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully",
      user,
      token,
    });
  } catch (err) {
    console.error("❌ OTP verification error:", err);
    return res.status(500).json({
      success: false,
      message: "Server error during OTP verification",
    });
  }
};

// ✅ Set user's name after OTP verification
exports.setName = async (req, res) => {
  const { email, name } = req.body;
  console.log(`✏️ Setting name for ${email} -> ${name}`);

  if (!email || !name) {
    return res
      .status(400)
      .json({ success: false, message: "Email and name are required" });
  }

  try {
    const user = await User.findOneAndUpdate(
      { email },
      { name },
      { new: true }
    );

    if (!user) {
      console.log("❌ User not found while setting name");
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    console.log("✅ Name updated successfully:", user);
    res.status(200).json({
      success: true,
      message: "Name updated successfully",
      user,
    });
  } catch (err) {
    console.error("❌ Set name error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.logout = (req, res) => {
  console.log("🚪 Logging out user, clearing cookie");
  res.clearCookie("token");
  res.status(200).json({ success: true, message: "Logged out successfully" });
};

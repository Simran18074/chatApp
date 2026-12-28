const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
  name: { type: String, default: "" },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: { type: String, default: "" },

  // ✅ New fields for settings
  avatar: { type: String, default: "" }, // profile picture
  status: { type: String, default: "Hey there! I am using ChatApp" },
  theme: { type: String, default: "light" }, // UI preference
  notifications: { type: Boolean, default: true },
  lastSeenVisible: { type: Boolean, default: true },
  showTypingIndicator: { type: Boolean, default: true },
  profileVisibility: {
    type: String,
    enum: ["everyone", "nobody"],
    default: "everyone",
  },
});

// Hash password only if it's set and modified
userSchema.pre("save", async function (next) {
  if (!this.isModified("password") || !this.password) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Password check
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);

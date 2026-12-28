const User = require("../models/User");

// ✅ Get all users (excluding current user)
const getAllUsers = async (req, res) => {
  try {
    const currentEmail = req.query.currentEmail;
    const users = await User.find(
      { email: { $ne: currentEmail } },
      "name email avatar status lastSeenVisible profileVisibility"
    );
    const sanitized = users.map((u) => {
      const obj = u.toObject();
      if (obj.profileVisibility === "nobody") {
        obj.avatar = "";
        obj.status = "";
      }
      return obj;
    });
    res.status(200).json(sanitized);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch users", error });
  }
};

// ✅ Update user settings
const updateSettings = async (req, res) => {
  try {
    const userId = req.user._id;
    console.log("Updating settings for userId:", userId);

    const {
      name,
      status,
      theme,
      notifications,
      lastSeenVisible,
      showTypingIndicator,
      profileVisibility,
    } = req.body;

    // Build update object dynamically to avoid overwriting with undefined
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (status !== undefined) updateData.status = status;
    if (theme !== undefined) updateData.theme = theme;
    if (notifications !== undefined) updateData.notifications = notifications;
    if (lastSeenVisible !== undefined)
      updateData.lastSeenVisible = lastSeenVisible;
    if (showTypingIndicator !== undefined)
      updateData.showTypingIndicator = showTypingIndicator;
    if (profileVisibility !== undefined)
      updateData.profileVisibility = profileVisibility;

    // If avatar is uploaded
    if (req.file) {
      updateData.avatar = `uploads/${req.file.filename}`;
      console.log("Avatar uploaded, updated avatar URL:", updateData.avatar);
    }

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, {
      new: true,
      select:
        "name email avatar status theme notifications lastSeenVisible showTypingIndicator profileVisibility",
    });

    if (!updatedUser)
      return res.status(404).json({ message: "User not found" });

    console.log("User updated successfully:", updatedUser);

    // ✅ Emit updated user info via socket
    const io = req.app.get("io");
    if (io) {
      io.emit("user_updated", updatedUser);
    }

    // Return full updated user info
    res.status(200).json(updatedUser);
  } catch (error) {
    console.error("Error updating user settings:", error);
    res.status(500).json({ message: "Failed to update settings", error });
  }
};

// ✅ Get current logged-in user
const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "name email avatar status theme notifications lastSeenVisible showTypingIndicator profileVisibility"
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { getAllUsers, updateSettings, getCurrentUser };

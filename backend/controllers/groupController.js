const Chat = require("../models/Chat");
const User = require("../models/User");

// Create a new group
const createGroup = async (req, res) => {
  try {
    const { groupName, participants, adminEmail } = req.body;

    if (!groupName || !participants || participants.length < 2) {
      return res.status(400).json({ 
        error: "Group name and at least 2 participants required" 
      });
    }

    // Find admin user
    const admin = await User.findOne({ email: adminEmail });
    if (!admin) {
      return res.status(404).json({ error: "Admin user not found" });
    }

    // Find all participant users
    const users = await User.find({ email: { $in: participants } });
    if (users.length !== participants.length) {
      return res.status(404).json({ error: "One or more participants not found" });
    }

    // Ensure admin is in participants
    const participantIds = users.map(u => u._id);
    if (!participantIds.some(id => id.equals(admin._id))) {
      participantIds.push(admin._id);
    }

    // Create group chat
    const newGroup = new Chat({
      isGroupChat: true,
      groupName,
      admin: admin._id,
      participants: participantIds,
    });

    await newGroup.save();
    
    // Populate participants for response
    await newGroup.populate("participants", "email name avatar");
    await newGroup.populate("admin", "email name");

    res.status(201).json(newGroup);
  } catch (error) {
    console.error("❌ Failed to create group:", error);
    res.status(500).json({ error: "Failed to create group" });
  }
};

// Get all groups for a user
const getGroups = async (req, res) => {
  try {
    const { userEmail } = req.query;

    if (!userEmail) {
      return res.status(400).json({ error: "User email required" });
    }

    const user = await User.findOne({ email: userEmail });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const groups = await Chat.find({
      isGroupChat: true,
      participants: user._id,
    })
      .populate("participants", "email name avatar")
      .populate("admin", "email name")
      .sort({ createdAt: -1 });

    res.json(groups);
  } catch (error) {
    console.error("❌ Failed to fetch groups:", error);
    res.status(500).json({ error: "Failed to fetch groups" });
  }
};

// Add participant to group
const addParticipant = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { userEmail, adminEmail } = req.body;

    const group = await Chat.findById(groupId);
    if (!group || !group.isGroupChat) {
      return res.status(404).json({ error: "Group not found" });
    }

    // Verify admin
    const admin = await User.findOne({ email: adminEmail });
    if (!admin || !group.admin.equals(admin._id)) {
      return res.status(403).json({ error: "Only admin can add participants" });
    }

    // Find user to add
    const userToAdd = await User.findOne({ email: userEmail });
    if (!userToAdd) {
      return res.status(404).json({ error: "User not found" });
    }

    // Check if already a participant
    if (group.participants.some(p => p.equals(userToAdd._id))) {
      return res.status(400).json({ error: "User already in group" });
    }

    group.participants.push(userToAdd._id);
    await group.save();

    await group.populate("participants", "email name avatar");
    await group.populate("admin", "email name");

    const io = req.app.get("io");
    if (io) {
      io.emit("group_updated", group);
    }

    res.json(group);
  } catch (error) {
    console.error("❌ Failed to add participant:", error);
    res.status(500).json({ error: "Failed to add participant" });
  }
};

// Remove participant from group
const removeParticipant = async (req, res) => {
  try {
    const { groupId, userId } = req.params;
    const { adminEmail } = req.body;

    const group = await Chat.findById(groupId);
    if (!group || !group.isGroupChat) {
      return res.status(404).json({ error: "Group not found" });
    }

    // Verify admin
    const admin = await User.findOne({ email: adminEmail });
    if (!admin || !group.admin.equals(admin._id)) {
      return res.status(403).json({ error: "Only admin can remove participants" });
    }

    // Remove participant
    group.participants = group.participants.filter(p => !p.equals(userId));
    await group.save();

    await group.populate("participants", "email name");
    await group.populate("admin", "email name");

    res.json(group);
  } catch (error) {
    console.error("❌ Failed to remove participant:", error);
    res.status(500).json({ error: "Failed to remove participant" });
  }
};

// Get group details
const getGroupDetails = async (req, res) => {
  try {
    const { groupId } = req.params;

    const group = await Chat.findById(groupId)
      .populate("participants", "email name avatar")
      .populate("admin", "email name");

    if (!group || !group.isGroupChat) {
      return res.status(404).json({ error: "Group not found" });
    }

    res.json(group);
  } catch (error) {
    console.error("❌ Failed to fetch group details:", error);
    res.status(500).json({ error: "Failed to fetch group details" });
  }
};

// Update group icon
const updateGroupIcon = async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!req.file) {
      return res.status(400).json({ error: "No icon file uploaded" });
    }

    const group = await Chat.findById(groupId);
    if (!group || !group.isGroupChat) {
      return res.status(404).json({ error: "Group not found" });
    }

    group.groupIcon = `uploads/${req.file.filename}`;
    await group.save();

    await group.populate("participants", "email name avatar");
    await group.populate("admin", "email name");

    const io = req.app.get("io");
    if (io) {
      io.emit("group_updated", group);
    }

    res.json(group);
  } catch (error) {
    console.error("❌ Failed to update group icon:", error);
    res.status(500).json({ error: "Failed to update group icon" });
  }
};

// Rename group
const renameGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { groupName } = req.body;

    if (!groupName || !groupName.trim()) {
      return res.status(400).json({ error: "Group name is required" });
    }

    const group = await Chat.findById(groupId);
    if (!group || !group.isGroupChat) {
      return res.status(404).json({ error: "Group not found" });
    }

    group.groupName = groupName.trim();
    await group.save();

    await group.populate("participants", "email name avatar");
    await group.populate("admin", "email name");

    const io = req.app.get("io");
    if (io) {
      io.emit("group_updated", group);
    }

    res.json(group);
  } catch (error) {
    console.error("❌ Failed to rename group:", error);
    res.status(500).json({ error: "Failed to rename group" });
  }
};

module.exports = {
  createGroup,
  getGroups,
  addParticipant,
  removeParticipant,
  getGroupDetails,
  updateGroupIcon,
  renameGroup,
};

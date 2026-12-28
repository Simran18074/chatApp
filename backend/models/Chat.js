const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema({
  name: String,
  isGroupChat: { type: Boolean, default: false },
  groupName: { type: String },
  groupIcon: { type: String, default: "" },
  admin: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Chat", chatSchema);

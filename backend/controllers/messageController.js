const Message = require("../models/Message");
const User = require("../models/User");
const Chat = require("../models/Chat");

const getMessages = async (req, res) => {
  const { chatId } = req.params;

  try {
    const messages = await Message.find({ chatId }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (error) {
    console.error("❌ Error fetching messages:", error);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
};

const postMessage = async (req, res) => {
  try {
    const { senderEmail, receiverEmail, text, chatId, isGroupMessage } = req.body;

    console.log("📥 Received message payload:", req.body);

    if (!senderEmail || !chatId) {
      return res
        .status(400)
        .json({ error: "senderEmail and chatId are required" });
    }

    // For group messages, receiverEmail is optional
    if (!isGroupMessage && !receiverEmail) {
      return res
        .status(400)
        .json({ error: "receiverEmail required for private messages" });
    }

    const senderUser = await User.findOne({ email: senderEmail });
    if (!senderUser) {
      return res.status(404).json({ error: "Sender not found" });
    }

    // Verify chat exists and user is a participant
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res.status(404).json({ error: "Chat not found" });
    }

    // Check if sender is a participant
    const isParticipant = chat.participants.some(p => p.equals(senderUser._id));
    if (!isParticipant) {
      return res.status(403).json({ error: "Not a participant of this chat" });
    }

    let receiverUser = null;
    if (receiverEmail && !isGroupMessage) {
      receiverUser = await User.findOne({ email: receiverEmail });
      if (!receiverUser) {
        return res.status(404).json({ error: "Recipient not found" });
      }
    }

    const uploadedFiles =
      req.files?.map((file) => ({
        name: file.originalname,
        url: `/uploads/${file.filename}`,
      })) ||
      req.body.files ||
      [];

    const emailToSockets = req.app.get("emailToSockets");
    const isReceiverOnline =
      !isGroupMessage &&
      receiverUser &&
      emailToSockets?.get(receiverUser.email)?.size > 0;

    const newMessage = new Message({
      senderEmail: senderUser.email,
      senderName: senderUser.name,
      receiverEmail: receiverUser?.email || null,
      chatId,
      isGroupMessage: isGroupMessage || false,
      status: isReceiverOnline ? "delivered" : "sent",
      text: text || "",
      files: uploadedFiles,
      timestamp: new Date(),
    });

    const savedMessage = await newMessage.save();

    res.status(201).json({
      ...savedMessage.toObject(),
      files: uploadedFiles,
    });
  } catch (error) {
    console.error("❗ Server Error:", error);
    res.status(500).json({ error: "Failed to save message" });
  }
};

module.exports = { getMessages, postMessage };

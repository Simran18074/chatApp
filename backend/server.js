const cors = require("cors");
require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const https = require("https");
const path = require("path");
const fs = require("fs");
const { Server } = require("socket.io");

const app = express();

// SSL Certificates
const privateKey = fs.readFileSync(
  path.join(__dirname, "certs", "key.pem"),
  "utf8"
);
const certificate = fs.readFileSync(
  path.join(__dirname, "certs", "cert.pem"),
  "utf8"
);
const credentials = { key: privateKey, cert: certificate };

// HTTPS Server
const server = https.createServer(credentials, app);

// Middleware
app.use(cors({ origin: "https://localhost:5173", credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Routes
const authRoutes = require("./routes/authRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const chatRoutes = require("./routes/chatRoutes");
const messageRoutes = require("./routes/messageRoutes");
const userRoutes = require("./routes/userRoutes");
const groupRoutes = require("./routes/groupRoutes");

app.use("/api/auth", authRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/users", userRoutes);
app.use("/api/groups", groupRoutes);

const uploadPath = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadPath)) fs.mkdirSync(uploadPath);
app.use("/uploads", express.static(uploadPath));

const User = require("./models/User");
const Chat = require("./models/Chat");
const Message = require("./models/Message");

// --- Socket.IO ---
const io = new Server(server, {
  cors: {
    origin: "https://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true,
  },
  transports: ["websocket"],
});

app.set("io", io);

const onlineUsers = new Map(); // socketId -> email
const emailToSockets = new Map(); // email -> Set(socketIds)
const activeCalls = new Map(); // email -> email (to track ongoing calls)

app.set("emailToSockets", emailToSockets);

const getRoomId = (email1, email2) => [email1, email2].sort().join("-");
const getSocketIds = (email) =>
  emailToSockets.get(email) ? [...emailToSockets.get(email)] : [];

io.on("connection", (socket) => {
  console.log("🔌 User connected:", socket.id);

  // --- Track online users ---
  socket.on("user_online", async (email) => {
    if (!email) return;

    if (!emailToSockets.has(email)) emailToSockets.set(email, new Set());
    emailToSockets.get(email).add(socket.id);

    // Mark undelivered private messages to this user as delivered
    try {
      const undelivered = await Message.find({
        receiverEmail: email,
        isGroupMessage: false,
        status: "sent",
      }).select("senderEmail");

      if (undelivered.length > 0) {
        await Message.updateMany(
          { receiverEmail: email, isGroupMessage: false, status: "sent" },
          { $set: { status: "delivered" } }
        );
        const senders = [...new Set(undelivered.map((m) => m.senderEmail))];
        senders.forEach((senderEmail) => {
          getSocketIds(senderEmail).forEach((sockId) => {
            io.to(sockId).emit("messages_delivered", { toEmail: email });
          });
        });
      }
    } catch (err) {
      console.error("Error marking messages delivered:", err);
    }

    try {
      const user = await User.findOne({ email }).select("lastSeenVisible");
      if (user?.lastSeenVisible === false) {
        io.emit("update_online_users", Array.from(new Set(onlineUsers.values())));
        return;
      }
    } catch (err) {
      console.error("Error checking lastSeenVisible:", err);
    }

    onlineUsers.set(socket.id, email);
    io.emit("update_online_users", Array.from(new Set(onlineUsers.values())));
    console.log(`📶 User online: ${email} (socket: ${socket.id})`);
  });

  // --- Join chat room ---
  socket.on("join_chat", ({ senderEmail, receiverEmail }) => {
    const roomId = getRoomId(senderEmail, receiverEmail);
    socket.join(roomId);
    console.log(`💬 ${senderEmail} joined chat room: ${roomId}`);
  });

  // --- Messaging ---
  socket.on("send_message", async (message) => {
    const { isGroupMessage, chatId } = message;
    
    if (isGroupMessage) {
      // Group message - broadcast to all participants
      try {
        const chat = await Chat.findById(chatId).populate("participants", "email");
        if (chat && chat.isGroupChat) {
          const senderUser = await User.findOne({ email: message.senderEmail });
          const enrichedMessage = {
            ...message,
            senderName: senderUser?.name || message.senderEmail,
          };
          
          // Emit to all participants
          chat.participants.forEach((participant) => {
            const participantSockets = getSocketIds(participant.email);
            participantSockets.forEach((sockId) => {
              io.to(sockId).emit("receive_message", enrichedMessage);
            });
          });
        }
      } catch (err) {
        console.error("❌ Error sending group message:", err);
      }
    } else {
      // Private message - use room
      const roomId = getRoomId(message.senderEmail, message.receiverEmail);
      try {
        const senderUser = await User.findOne({ email: message.senderEmail });
        const receiverOnline = getSocketIds(message.receiverEmail).length > 0;
        const status =
          message.status === "read"
            ? "read"
            : receiverOnline
            ? "delivered"
            : "sent";

        const enrichedMessage = {
          ...message,
          status,
          senderName: senderUser?.name || message.senderEmail,
        };
        io.to(roomId).emit("receive_message", enrichedMessage);
      } catch (err) {
        console.error("❌ Error sending message:", err);
      }
    }
  });

  // --- Mark messages as read ---
  socket.on("mark_read", async ({ chatId, readerEmail, senderEmail }) => {
    if (!chatId || !readerEmail) return;
    try {
      await Message.updateMany(
        {
          chatId,
          receiverEmail: readerEmail,
          isGroupMessage: false,
          status: { $ne: "read" },
        },
        { $set: { status: "read" } }
      );

      if (senderEmail) {
        const roomId = getRoomId(readerEmail, senderEmail);
        io.to(roomId).emit("messages_read", { chatId, readerEmail });
        getSocketIds(senderEmail).forEach((sockId) => {
          io.to(sockId).emit("messages_read", { chatId, readerEmail });
        });
      }
    } catch (err) {
      console.error("❌ Error marking messages read:", err);
    }
  });

  // --- Typing indicator ---
  socket.on("typing", ({ senderEmail, receiverEmail }) => {
    const roomId = getRoomId(senderEmail, receiverEmail);
    socket.to(roomId).emit("typing", { senderEmail });
  });
  socket.on("stop_typing", ({ senderEmail, receiverEmail }) => {
    const roomId = getRoomId(senderEmail, receiverEmail);
    socket.to(roomId).emit("stop_typing", { senderEmail });
  });

  // --- WebRTC Calls ---
  socket.on("call-user", ({ to, from, name, offer }) => {
    const targetSockets = getSocketIds(to);
    if (!targetSockets.length) {
      socket.emit("user-unavailable", { to });
      return;
    }

    // Check if either user is already in a call
    if (activeCalls.has(to) || activeCalls.has(from)) {
      socket.emit("user-busy", { to });
      return;
    }

    // Mark active call
    activeCalls.set(from, to);
    activeCalls.set(to, from);

    targetSockets.forEach((sockId) => {
      io.to(sockId).emit("incoming-call", { from, name, offer });
    });

    console.log(`📞 ${from} is calling ${to}`);
  });

  socket.on("make-answer", ({ to, from, answer }) => {
    const targetSockets = getSocketIds(to);
    targetSockets.forEach((sockId) =>
      io.to(sockId).emit("call-answered", { from, answer })
    );
  });

  socket.on("ice-candidate", ({ to, candidate }) => {
    const targetSockets = getSocketIds(to);
    targetSockets.forEach((sockId) =>
      io.to(sockId).emit("ice-candidate", candidate)
    );
  });

  socket.on("end-call", ({ to, from }) => {
    const targetSockets = getSocketIds(to);
    targetSockets.forEach((sockId) => io.to(sockId).emit("end-call"));

    if (activeCalls.get(from) === to) activeCalls.delete(from);
    if (activeCalls.get(to) === from) activeCalls.delete(to);
  });

  socket.on("reject-call", ({ to, from }) => {
    const targetSockets = getSocketIds(to);
    targetSockets.forEach((sockId) => {
      io.to(sockId).emit("call-rejected", { by: from });
      io.to(sockId).emit("end-call");
    });

    if (activeCalls.get(from) === to) activeCalls.delete(from);
    if (activeCalls.get(to) === from) activeCalls.delete(to);
  });

  // --- Disconnect cleanup ---
  socket.on("disconnect", () => {
    const email = onlineUsers.get(socket.id);
    if (!email) return;

    onlineUsers.delete(socket.id);

    const sockets = emailToSockets.get(email);
    if (sockets) {
      sockets.delete(socket.id);
      if (!sockets.size) emailToSockets.delete(email);
    }

    // End active call if user disconnects
    if (activeCalls.has(email)) {
      const other = activeCalls.get(email);
      const otherSockets = getSocketIds(other);
      otherSockets.forEach((sockId) => io.to(sockId).emit("end-call"));
      activeCalls.delete(email);
      activeCalls.delete(other);
    }

    io.emit("update_online_users", Array.from(new Set(onlineUsers.values())));
    console.log(`🔌 User disconnected: ${email} (socket: ${socket.id})`);
  });
});

// --- Connect MongoDB & Start Server ---
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    const PORT = process.env.PORT || 5000;
    server.listen(PORT, () =>
      console.log(`✅ HTTPS + WSS server running at https://localhost:${PORT}`)
    );
  })
  .catch((err) => console.error("❌ MongoDB connection failed:", err));

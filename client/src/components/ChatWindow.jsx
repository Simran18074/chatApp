import { useEffect, useState, useRef, useMemo } from "react";
import api from "../api";
import { v4 as uuidv4 } from "uuid";
import { FiVideo } from "react-icons/fi";
import socket from "../socket";
import MessageInput from "./MessageInput";
import VideoCall from "./VideoCall";
import MediaPreviewModal from "./MediaPreviewModal";

const ChatWindow = ({ selectedUser, currentUser }) => {
  const [messages, setMessages] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [chatId, setChatId] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [typingUser, setTypingUser] = useState(null);
  const [inCall, setInCall] = useState(false);
  const [incomingCallData, setIncomingCallData] = useState(null);
  const [previewMedia, setPreviewMedia] = useState(null);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const chatIdRef = useRef(null);

  const roomId = useMemo(
    () =>
      selectedUser && currentUser
        ? [currentUser.email, selectedUser.email].sort().join("-")
        : null,
    [selectedUser, currentUser]
  );

  // --- Fetch chat & messages ---
  useEffect(() => {
    if (!selectedUser || !currentUser) return;

    const fetchChatAndMessages = async () => {
      try {
        const { data: chat } = await api.post(
          "/api/chats",
          { participants: [currentUser.email, selectedUser.email] }
        );
        setChatId(chat._id);
        chatIdRef.current = chat._id;

        const { data: msgs } = await api.get(
          `/api/messages/${chat._id}`
        );
        setMessages(msgs);

        socket.emit("mark_read", {
          chatId: chat._id,
          readerEmail: currentUser.email,
          senderEmail: selectedUser.email,
        });
      } catch (err) {
        console.error(err);
      }
    };

    fetchChatAndMessages();
  }, [selectedUser, currentUser]);

  // --- Socket listeners ---
  useEffect(() => {
    if (!roomId) return;

    socket.emit("join_chat", {
      senderEmail: currentUser.email,
      receiverEmail: selectedUser.email,
    });

    // --- Receive chat messages ---
    const handleReceive = (incomingMsg) => {
      if (incomingMsg.isGroupMessage) return;
      if (
        chatIdRef.current &&
        incomingMsg.chatId &&
        incomingMsg.chatId !== chatIdRef.current
      ) {
        return;
      }
      if (
        incomingMsg.senderEmail !== selectedUser.email &&
        incomingMsg.senderEmail !== currentUser.email
      ) {
        return;
      }

      setMessages((prev) => {
        const exists = prev.some(
          (msg) =>
            (msg._id && msg._id === incomingMsg._id) ||
            (msg.localId && msg.localId === incomingMsg.localId)
        );
        if (exists) {
          return prev.map((msg) =>
            (msg._id && msg._id === incomingMsg._id) ||
            (msg.localId && msg.localId === incomingMsg.localId)
              ? { ...msg, ...incomingMsg }
              : msg
          );
        }
        return [...prev, incomingMsg];
      });

      if (
        incomingMsg.senderEmail === selectedUser.email &&
        (incomingMsg.chatId || chatIdRef.current)
      ) {
        socket.emit("mark_read", {
          chatId: incomingMsg.chatId || chatIdRef.current,
          readerEmail: currentUser.email,
          senderEmail: selectedUser.email,
        });
      }
    };

    const handleMessagesDelivered = ({ toEmail }) => {
      if (toEmail !== selectedUser.email) return;
      setMessages((prev) =>
        prev.map((msg) =>
          msg.senderEmail === currentUser.email &&
          (!msg.status || msg.status === "sent")
            ? { ...msg, status: "delivered" }
            : msg
        )
      );
    };

    const handleMessagesRead = ({ chatId: readChatId, readerEmail }) => {
      if (readerEmail !== selectedUser.email) return;
      if (chatIdRef.current && readChatId !== chatIdRef.current) return;
      setMessages((prev) =>
        prev.map((msg) =>
          msg.senderEmail === currentUser.email
            ? { ...msg, status: "read" }
            : msg
        )
      );
    };

    // --- Typing indicator ---
    const handleTyping = ({ senderEmail }) => {
      if (senderEmail === selectedUser.email) {
        setTypingUser(senderEmail);
        setIsTyping(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
          setIsTyping(false);
          setTypingUser(null);
        }, 1500);
      }
    };

    socket.on("receive_message", handleReceive);
    socket.on("messages_delivered", handleMessagesDelivered);
    socket.on("messages_read", handleMessagesRead);
    socket.on("typing", handleTyping);
    socket.on("stop_typing", ({ senderEmail }) => {
      if (senderEmail === selectedUser.email) {
        setIsTyping(false);
        setTypingUser(null);
      }
    });

    // --- Video call handling ---
    socket.on("incoming-call", (data) => {
      if (data && data.offer) {
        setIncomingCallData(data);
        setInCall(true);
      }
    });

    socket.on("end-call", () => {
      setInCall(false);
      setIncomingCallData(null);
    });

    socket.on("call-rejected", () => {
      setInCall(false);
      setIncomingCallData(null);
    });

    return () => {
      socket.off("receive_message", handleReceive);
      socket.off("messages_delivered", handleMessagesDelivered);
      socket.off("messages_read", handleMessagesRead);
      socket.off("typing", handleTyping);
      socket.off("stop_typing");
      socket.off("incoming-call");
      socket.off("end-call");
      socket.off("call-rejected");

      socket.emit("leave_chat", {
        senderEmail: currentUser.email,
        receiverEmail: selectedUser.email,
      });
    };
  }, [selectedUser, currentUser, roomId]);

  // --- Scroll to bottom ---
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // --- Send message ---
  const handleSend = async ({ text, files }) => {
    const timestamp = new Date().toISOString();
    const localId = uuidv4();
    const message = {
      senderEmail: currentUser.email,
      receiverEmail: selectedUser.email,
      text,
      chatId,
      files,
      timestamp,
      roomId,
      localId,
    };

    try {
      setMessages((prev) => [...prev, message]);
      const { data: savedMessage } = await api.post(
        "/api/messages",
        message
      );
      setMessages((prev) =>
        prev.map((m) =>
          m.localId === localId ? { ...savedMessage, localId } : m
        )
      );
      socket.emit("send_message", { ...savedMessage, localId, roomId });
    } catch (err) {
      console.error("Send failed:", err);
    }
  };

  const isImageFile = (fileName) => /\.(jpe?g|png|gif|webp)$/i.test(fileName);
  const isVideoFile = (fileName) => /\.(mp4|webm|ogg|mov)$/i.test(fileName);

  const formatMessageDate = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = date.toDateString() === yesterday.toDateString();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

    if (isToday)
      return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    if (isYesterday) return "Yesterday";
    if (diffDays < 7) return date.toLocaleDateString([], { weekday: "long" });
    return date.toLocaleDateString();
  };

  if (!selectedUser)
    return <div className="p-4 text-white">Select a user to chat</div>;

  return (
    <div className="flex flex-col h-screen overflow-hidden relative">
      {/* Header */}
      <div className="p-4 bg-transparent shadow-sm flex justify-between items-center pt-6 flex-shrink-0">
        <div className="font-semibold text-lg text-white flex items-center space-x-2">
          <span>{selectedUser.name}</span>
        </div>
        {!inCall && !incomingCallData && (
          <button
            onClick={() => setInCall(true)}
            className="p-2 rounded-full bg-blue-500 hover:bg-blue-600 transition"
            title="Start Video Call"
          >
            <FiVideo className="text-white h-5 w-5" />
          </button>
        )}
      </div>

      {/* Fullscreen Video Call Component */}
      {selectedUser && (inCall || incomingCallData) && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md p-4">
          <VideoCall
            currentUser={currentUser}
            selectedUser={selectedUser}
            startCallImmediately={inCall && !incomingCallData}
            incomingCallData={incomingCallData}
            onEndCall={() => {
              setInCall(false);
              setIncomingCallData(null);
            }}
          />
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-transparent custom-scrollbar">
        {messages.map((msg) => {
          const isMe = msg.senderEmail === currentUser.email;
          const senderName = isMe ? currentUser.name : selectedUser.name;
          return (
            <div
              key={msg._id || msg.localId}
              className={`flex ${isMe ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-xs p-3 rounded-xl shadow-md text-sm backdrop-blur-md bg-white/10 border border-white/20 text-white overflow-hidden ${
                  isMe ? "rounded-br-none" : "rounded-bl-none"
                }`}
              >
                <div className="flex justify-between items-center mb-1 text-xs opacity-90">
                  <span className="font-bold">{senderName}</span>
                  <span className="ml-4 flex items-center gap-1">
                    <span>{formatMessageDate(msg.timestamp)}</span>
                    {isMe && (
                      <span
                        className={
                          msg.status === "read"
                            ? "text-sky-400 font-bold"
                            : "text-gray-300"
                        }
                        title={
                          msg.status === "read"
                            ? "Read"
                            : msg.status === "delivered"
                            ? "Delivered"
                            : "Sent"
                        }
                      >
                        {msg.status === "delivered" || msg.status === "read"
                          ? "✓✓"
                          : "✓"}
                      </span>
                    )}
                  </span>
                </div>
                {msg.text && <p className="mb-1">{msg.text}</p>}
                {msg.files?.map((file, idx) => {
                  const fileName =
                    file.name || file.url?.split("/").pop() || "file";
                  return (
                    <div key={idx} className="mt-1">
                      {isImageFile(fileName) ? (
                        <img
                          src={file.url}
                          alt={fileName}
                          onClick={() =>
                            setPreviewMedia({
                              url: file.url,
                              name: fileName,
                              type: "image",
                            })
                          }
                          className="w-full max-w-full max-h-60 object-cover rounded-lg cursor-pointer hover:opacity-90 transition"
                        />
                      ) : isVideoFile(fileName) ? (
                        <video
                          src={file.url}
                          onClick={() =>
                            setPreviewMedia({
                              url: file.url,
                              name: fileName,
                              type: "video",
                            })
                          }
                          className="w-full max-w-full max-h-60 rounded-lg cursor-pointer hover:opacity-90 transition"
                        />
                      ) : (
                        <a
                          href={file.url}
                          download={fileName}
                          className="text-xs underline"
                          title={fileName}
                        >
                          📎 {fileName}
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing Indicator */}
      {isTyping && typingUser === selectedUser.email && (
        <div className="text-gray-300 italic text-sm px-4 mb-2 flex-shrink-0">
          {selectedUser.name || "User"} is typing...
        </div>
      )}

      {/* Message Input */}
      <div className="p-4 border-t bg-transparent">
        <MessageInput
          onSend={handleSend}
          messages={messages}
          setMessages={setMessages}
          selectedFiles={selectedFiles}
          setSelectedFiles={setSelectedFiles}
          currentUser={currentUser}
          selectedUser={selectedUser}
        />
      </div>
      {/* Fullscreen Media Popup */}
      <MediaPreviewModal
        media={previewMedia}
        onClose={() => setPreviewMedia(null)}
      />
    </div>
  );
};

export default ChatWindow;

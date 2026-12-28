import { useState, useRef, useEffect } from "react";
import EmojiPicker from "emoji-picker-react";
import { Paperclip, Smile } from "lucide-react";
import api from "../api";
import socket from "../socket";

const MessageInput = ({
  onSend,
  currentUser,
  selectedUser,
  selectedChat,
  isGroupChat = false,
  setTypingUser,
  setIsTyping,
}) => {
  const [input, setInput] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [files, setFiles] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const typingTimeoutRef = useRef(null);
  const pickerRef = useRef(null);

  // Emit typing events
  const emitTyping = () => {
    if (!selectedUser) return;

    let showTyping = currentUser?.showTypingIndicator !== false;
    try {
      const stored = JSON.parse(localStorage.getItem("user") || "{}");
      if (stored.showTypingIndicator === false) showTyping = false;
    } catch {
      // ignore parse error
    }
    if (!showTyping) return;

    socket.emit("typing", {
      senderEmail: currentUser.email,
      receiverEmail: selectedUser.email,
    });

    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stop_typing", {
        senderEmail: currentUser.email,
        receiverEmail: selectedUser.email,
      });
    }, 1000);
  };

  const stopTypingImmediately = () => {
    clearTimeout(typingTimeoutRef.current);
    if (!selectedUser) return;

    socket.emit("stop_typing", {
      senderEmail: currentUser.email,
      receiverEmail: selectedUser.email,
    });
  };

  const handleEmojiClick = (emojiData) => {
    setInput((prev) => prev + emojiData.emoji);
    emitTyping();
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed && files.length === 0) return;

    stopTypingImmediately();
    setIsSending(true);

    let uploadedFiles = [];

    try {
      if (files.length > 0) {
        const formData = new FormData();
        files.forEach((file) => formData.append("files", file));
        setIsUploading(true);

        const res = await api.post(
          "/api/upload",
          formData,
          { headers: { "Content-Type": "multipart/form-data" } }
        );
        uploadedFiles = res.data.files;
      }

      const messageData = {
        senderEmail: currentUser.email,
        text: trimmed,
        files: uploadedFiles,
        timestamp: new Date().toISOString(),
      };

      if (selectedChat?.isGroupChat || isGroupChat) {
        if (selectedChat?._id) messageData.chatId = selectedChat._id;
      } else if (selectedUser?.email) {
        messageData.receiverEmail = selectedUser.email;
      }

      onSend(messageData);
      setInput("");
      setFiles([]);
      setShowEmojiPicker(false);
    } catch (error) {
      console.error("Message send failed", error);
      alert("Message send failed");
    } finally {
      setIsUploading(false);
      setIsSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    } else {
      emitTyping();
    }
  };

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files);
    setFiles((prev) => [...prev, ...selected]);
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files);
    setFiles((prev) => [...prev, ...dropped]);
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const isImageFile = (file) => file.type.startsWith("image/");

  // Listen for remote user's stop typing
  useEffect(() => {
    const handleStopTyping = ({ senderEmail }) => {
      if (senderEmail === selectedUser?.email) {
        setIsTyping?.(false); // optional chaining prevents crash
        setTypingUser?.(null);
      }
    };

    socket.on("stop_typing", handleStopTyping);
    return () => {
      socket.off("stop_typing", handleStopTyping);
    };
  }, [selectedUser, setIsTyping, setTypingUser]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
    }

    if (showEmojiPicker) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showEmojiPicker]);

  return (
    <div
      className={`mt-2 space-y-2 relative p-2 rounded-lg border transition-colors 
      bg-white/10 backdrop-blur-md border-white/20 
      ${isDragging ? "border-blue-400 bg-blue-500/20" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragging(false);
      }}
      onDrop={handleFileDrop}
    >
      {files.length > 0 && (
        <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
          {files.map((file, index) => (
            <div
              key={index}
              className="flex items-center justify-between text-sm text-white bg-white/10 p-2 rounded border border-white/20"
            >
              <div className="flex items-center gap-2 min-w-0">
                {isImageFile(file) && (
                  <img
                    src={URL.createObjectURL(file)}
                    alt={file.name}
                    className="w-10 h-10 object-cover rounded flex-shrink-0"
                  />
                )}
                <span className="truncate max-w-[150px] sm:max-w-[250px] md:max-w-[350px]">
                  {file.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => removeFile(index)}
                className="text-red-400 hover:text-red-600 font-bold flex-shrink-0"
              >
                ❌
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
        {/* Emoji button */}
        <button
          type="button"
          onClick={() => setShowEmojiPicker((prev) => !prev)}
          className="shrink-0"
        >
          <Smile className="text-white hover:text-blue-300 w-6 h-6" />
        </button>

        {/* Attachment */}
        <label className="cursor-pointer shrink-0">
          <Paperclip className="text-white hover:text-blue-300 w-6 h-6" />
          <input
            type="file"
            className="hidden"
            onChange={handleFileChange}
            multiple
          />
        </label>

        {/* Input */}
        <input
          className="flex-1 min-w-[120px] p-2 bg-transparent border border-white/20 rounded 
          focus:outline-none focus:ring-2 focus:ring-blue-500 text-white 
          placeholder-gray-300 text-sm sm:text-base"
          type="text"
          placeholder="Type a message or drag files..."
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            emitTyping();
          }}
          onKeyDown={handleKeyPress}
          onBlur={stopTypingImmediately}
        />

        {/* Send button */}
        <button
          type="button"
          className={`px-3 sm:px-4 py-2 rounded text-white text-sm sm:text-base 
          ${
            isUploading || (!input.trim() && files.length === 0)
              ? "bg-gray-400/50 cursor-not-allowed"
              : "bg-blue-500 hover:bg-blue-600"
          }`}
          onClick={handleSend}
          disabled={isUploading || (!input.trim() && files.length === 0)}
        >
          {isUploading ? "Uploading..." : "Send"}
        </button>
      </div>

      {/* Emoji Picker */}
      {showEmojiPicker && (
        <div
          ref={pickerRef}
          className="absolute bottom-full mb-2 left-0 z-20 
      w-64 sm:w-72 md:w-80 lg:w-96 
      rounded-xl shadow-xl 
      bg-gradient-to-br from-purple-800/90 via-purple-900/80 to-purple-950/90
      backdrop-blur-md border border-purple-400/30 text-white
      overflow-hidden"
        >
          <EmojiPicker
            onEmojiClick={handleEmojiClick}
            theme="dark"
            width="100%"
          />
        </div>
      )}
    </div>
  );
};

export default MessageInput;

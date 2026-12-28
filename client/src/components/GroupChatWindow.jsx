import { useEffect, useState, useRef } from "react";
import api from "../api";
import { v4 as uuidv4 } from "uuid";
import socket from "../socket";
import MessageInput from "./MessageInput";
import GroupInfoModal from "./GroupInfoModal";
import MediaPreviewModal from "./MediaPreviewModal";

const getGroupIconUrl = (path) => {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const normalized = path.replace(/\\/g, "/").replace(/^\/+/, "");
  return `/${normalized}`;
};

const GroupChatWindow = ({ selectedGroup, currentUser }) => {
  const [groupDetails, setGroupDetails] = useState(selectedGroup);
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const [previewMedia, setPreviewMedia] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatId, setChatId] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [typingUser, setTypingUser] = useState(null);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    setGroupDetails(selectedGroup);
  }, [selectedGroup]);

  // --- Fetch group chat and messages ---
  useEffect(() => {
    if (!selectedGroup || !currentUser) return;

    const fetchGroupMessages = async () => {
      try {
        setChatId(selectedGroup._id);

        const { data: msgs } = await api.get(
          `/api/messages/${selectedGroup._id}`
        );
        setMessages(msgs);
      } catch (err) {
        console.error("Failed to fetch group messages:", err);
      }
    };

    fetchGroupMessages();
  }, [selectedGroup, currentUser]);

  // --- Socket listeners for group messages ---
  useEffect(() => {
    if (!selectedGroup || !currentUser) return;

    // Listen for group messages
    const handleReceive = (incomingMsg) => {
      // Only add if it's for this group
      if (incomingMsg.chatId === selectedGroup._id) {
        setMessages((prev) => {
          const exists = prev.some(
            (msg) =>
              (msg._id && msg._id === incomingMsg._id) ||
              (msg.localId && msg.localId === incomingMsg.localId)
          );
          if (exists) return prev;
          return [...prev, incomingMsg];
        });
      }
    };

    const handleGroupUpdated = (updatedGroup) => {
      if (updatedGroup._id === selectedGroup._id) {
        setGroupDetails(updatedGroup);
        try {
          localStorage.setItem("selectedChat", JSON.stringify(updatedGroup));
        } catch {
          // ignore
        }
      }
    };

    socket.on("receive_message", handleReceive);
    socket.on("group_updated", handleGroupUpdated);

    return () => {
      socket.off("receive_message", handleReceive);
      socket.off("group_updated", handleGroupUpdated);
    };
  }, [selectedGroup, currentUser]);

  // --- Scroll to bottom ---
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // --- Send group message ---
  const handleSend = async ({ text, files }) => {
    const timestamp = new Date().toISOString();
    const localId = uuidv4();
    const message = {
      senderEmail: currentUser.email,
      senderName: currentUser.name,
      text,
      chatId: selectedGroup._id,
      files,
      timestamp,
      localId,
      isGroupMessage: true,
    };

    try {
      setMessages((prev) => [...prev, message]);
      const { data: savedMessage } = await api.post(
        "/api/messages",
        message
      );
      socket.emit("send_message", { 
        ...savedMessage, 
        localId, 
        isGroupMessage: true,
        chatId: selectedGroup._id 
      });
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

  if (!selectedGroup)
    return <div className="p-4 text-white">Select a group to chat</div>;

  const currentGroup = groupDetails || selectedGroup;
  const groupIconUrl = getGroupIconUrl(currentGroup.groupIcon);

  return (
    <div className="flex flex-col h-screen overflow-hidden relative">
      {/* Header (click to view group info, members, admin & upload icon) */}
      <div className="p-4 bg-transparent shadow-sm flex justify-between items-center pt-6 flex-shrink-0">
        <button
          type="button"
          onClick={() => setShowGroupInfo(true)}
          className="font-semibold text-lg text-white flex items-center space-x-3 hover:bg-white/10 px-2.5 py-1.5 rounded-xl transition text-left"
          title="Click to view group info & members"
        >
          <div className="w-9 h-9 rounded-full overflow-hidden border border-white/30 bg-white/10 flex items-center justify-center shrink-0">
            {groupIconUrl ? (
              <img
                src={groupIconUrl}
                alt={currentGroup.groupName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-base">👥</span>
            )}
          </div>
          <div>
            <span>{currentGroup.groupName}</span>
            <span className="text-sm text-gray-300 font-normal ml-2">
              ({currentGroup.participants?.length || 0} members)
            </span>
          </div>
        </button>
      </div>

      <GroupInfoModal
        isOpen={showGroupInfo}
        onClose={() => setShowGroupInfo(false)}
        group={currentGroup}
        currentUser={currentUser}
        onGroupUpdated={(updated) => {
          setGroupDetails(updated);
          try {
            localStorage.setItem("selectedChat", JSON.stringify(updated));
          } catch {
            // ignore
          }
        }}
      />

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-transparent custom-scrollbar">
        {messages.map((msg) => {
          const isMe = msg.senderEmail === currentUser.email;
          const senderName = msg.senderName || msg.senderEmail;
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
                  <span className="ml-4">
                    {formatMessageDate(msg.timestamp)}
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
      {isTyping && typingUser && (
        <div className="text-gray-300 italic text-sm px-4 mb-2 flex-shrink-0">
          {typingUser} is typing...
        </div>
      )}

      {/* Message Input */}
      <div className="p-4 border-t bg-transparent">
        <MessageInput
          onSend={handleSend}
          messages={messages}
          setMessages={setMessages}
          currentUser={currentUser}
          selectedChat={currentGroup}
          isGroupChat={true}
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

export default GroupChatWindow;

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import AppLayout from "../layouts/AppLayout";
import Sidebar from "../components/Sidebar";
import ChatWindow from "../components/ChatWindow";
import GroupChatWindow from "../components/GroupChatWindow";

const Chat = ({ currentUser: propUser, token }) => {
  const [currentUser, setCurrentUser] = useState(propUser || null);
  const [chatWith, setChatWith] = useState(null);
  const [selectedChat, setSelectedChat] = useState(() => {
    try {
      const saved = localStorage.getItem("selectedChat");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [invalidUser, setInvalidUser] = useState(false);

  const navigate = useNavigate();

  // ✅ Verify user exists in DB
  useEffect(() => {
    const verifyUser = async () => {
      if (!currentUser) return;
      try {
        const { data } = await api.get("/api/users", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const exists = data.some((u) => u.email === currentUser.email);
        if (!exists) setInvalidUser(true);
      } catch (err) {
        console.error("Error verifying user: ", err);
        alert("Server error while checking user.");
      }
    };
    verifyUser();
  }, [currentUser, token]);

  // Redirect after 2 sec if invalid
  useEffect(() => {
    if (invalidUser) {
      const timer = setTimeout(() => {
        localStorage.removeItem("user");
        navigate("/signup");
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [invalidUser, navigate]);

  // Handle user/group selection
  const handleSelectChat = (chatObj) => {
    if (!currentUser) return;
    setSelectedChat(chatObj);
    if (chatObj) {
      localStorage.setItem("selectedChat", JSON.stringify(chatObj));
    } else {
      localStorage.removeItem("selectedChat");
    }
  };

  // Not logged in
  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-600 text-lg">
        You must be logged in to access the chat.
      </div>
    );
  }

  // Invalid user
  if (invalidUser) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-600 text-lg">
        User not found. Redirecting to sign-up...
      </div>
    );
  }

  return (
    <AppLayout>
      <Sidebar
        user={currentUser}
        onSelectUser={handleSelectChat}
        selectedUserProp={selectedChat}
      />

      {/* Chat Content */}
      {selectedChat ? (
        <div className="flex-1 overflow-y-auto p-4">
          {selectedChat.isGroupChat ? (
            <GroupChatWindow
              selectedGroup={selectedChat}
              currentUser={currentUser}
            />
          ) : (
            <ChatWindow selectedUser={selectedChat} currentUser={currentUser} />
          )}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-500 text-lg">
          Please select a chat from the sidebar to start messaging.
        </div>
      )}
    </AppLayout>
  );
};

export default Chat;

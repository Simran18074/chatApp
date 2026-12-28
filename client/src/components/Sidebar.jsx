import React, { useEffect, useState } from "react";
import axios from "axios";
import socket from "../socket";
import Settings from "../pages/Settings";
import CreateGroupModal from "./CreateGroupModal";

const MIN_SIDEBAR_WIDTH = 180;
const MAX_SIDEBAR_WIDTH = 480;
const DEFAULT_SIDEBAR_WIDTH = 256;

const Sidebar = ({ user, onSelectUser, selectedUserProp }) => {
  const [availableUsers, setAvailableUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [activeTab, setActiveTab] = useState(
    () => localStorage.getItem("sidebarActiveTab") || null
  ); // 'private', 'group', 'settings'
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(user);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(
    () => localStorage.getItem("showCreateGroupModal") === "true"
  );
  const [isResizing, setIsResizing] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = Number(localStorage.getItem("sidebarWidth"));
    if (!Number.isNaN(saved) && saved >= MIN_SIDEBAR_WIDTH && saved <= MAX_SIDEBAR_WIDTH) {
      return saved;
    }
    return DEFAULT_SIDEBAR_WIDTH;
  });

  // ✅ Helper to normalize avatar path (uses Vite /uploads proxy)
  const getAvatarUrl = (avatarPath) => {
    if (!avatarPath) return null;
    if (avatarPath.startsWith("http")) return avatarPath;
    const normalized = avatarPath.replace(/\\/g, "/").replace(/^\/+/, "");
    return `/${normalized}`;
  };

  // Update currentUser if prop changes
  useEffect(() => {
    if (!user) {
      setCurrentUser(null);
      return;
    }
    setCurrentUser({
      ...user,
      avatar: getAvatarUrl(user.avatar),
    });
  }, [user]);

  // Fetch all users except current user
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await axios.get(`/api/users`, {
          params: { currentEmail: user.email },
        });

        // ✅ Normalize avatar for each user
        const normalizedUsers = (res.data || []).map((u) => ({
          ...u,
          avatar: u.avatar ? getAvatarUrl(u.avatar) : null,
        }));

        setAvailableUsers(normalizedUsers);
      } catch (error) {
        console.error("Failed to fetch users:", error);
      }
    };

    if (user?.email) fetchUsers();
  }, [user]);

  // Fetch groups
  useEffect(() => {
    const fetchGroups = async () => {
      try {
        const res = await axios.get(`/api/groups`, {
          params: { userEmail: user.email },
        });
        setGroups(res.data || []);
      } catch (error) {
        console.error("Failed to fetch groups:", error);
      }
    };

    if (user?.email) fetchGroups();
  }, [user]);

  // Setup socket events for online users
  useEffect(() => {
    if (!user?.email) return;

    socket.emit("user_online", user.email);

    socket.on("update_online_users", (users) => {
      setOnlineUsers(users);
    });

    socket.on("connect_error", (err) => {
      console.error("Socket connection error:", err);
    });

    // ✅ Normalize avatar on user update
    socket.on("user_updated", (updatedUser) => {
      const isSelf = updatedUser.email === currentUser.email;
      const hideProfile = !isSelf && updatedUser.profileVisibility === "nobody";
      const normalized = {
        ...updatedUser,
        avatar: hideProfile
          ? null
          : updatedUser.avatar
          ? getAvatarUrl(updatedUser.avatar)
          : null,
        status: hideProfile ? "" : updatedUser.status,
      };

      // Update current user if it's the same
      if (isSelf) {
        setCurrentUser((prev) => ({ ...prev, ...normalized }));
      }

      // Update availableUsers list
      setAvailableUsers((prevUsers) =>
        prevUsers.map((u) =>
          u.email === normalized.email ? { ...u, ...normalized } : u
        )
      );
    });

    socket.on("group_updated", (updatedGroup) => {
      setGroups((prev) =>
        prev.map((g) => (g._id === updatedGroup._id ? updatedGroup : g))
      );
    });

    return () => {
      socket.off("update_online_users");
      socket.off("connect_error");
      socket.off("user_updated");
      socket.off("group_updated");
    };
  }, [user, currentUser.email]);

  const isUserOnline = (email) => onlineUsers.includes(email);

  const toggleTab = (tab) => {
    const next = activeTab === tab ? null : tab;
    setActiveTab(next);
    if (next) {
      localStorage.setItem("sidebarActiveTab", next);
    } else {
      localStorage.removeItem("sidebarActiveTab");
    }
  };

  const setCreateGroupOpen = (open) => {
    setShowCreateGroupModal(open);
    if (open) {
      localStorage.setItem("showCreateGroupModal", "true");
    } else {
      localStorage.removeItem("showCreateGroupModal");
    }
  };

  const updateSidebarWidth = (nextWidth) => {
    const clamped = Math.min(
      MAX_SIDEBAR_WIDTH,
      Math.max(MIN_SIDEBAR_WIDTH, nextWidth)
    );
    setSidebarWidth(clamped);
    localStorage.setItem("sidebarWidth", String(clamped));
  };

  const handleResizeStart = (e) => {
    e.preventDefault();
    setIsResizing(true);
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";

    const handleMouseMove = (moveEvent) => {
      updateSidebarWidth(startWidth + (moveEvent.clientX - startX));
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  return (
    <div
      className="relative shrink-0 h-screen bg-transparent p-4 border-r border-white/20 flex flex-col"
      style={{ width: `${sidebarWidth}px` }}
    >
      {/* Smooth drag-resize border (Antigravity / VS Code style) */}
      <div
        onMouseDown={handleResizeStart}
        onDoubleClick={() => updateSidebarWidth(DEFAULT_SIDEBAR_WIDTH)}
        className={`absolute top-0 -right-[2px] w-[5px] h-full cursor-ew-resize transition-colors duration-150 z-20 ${
          isResizing ? "bg-blue-500" : "hover:bg-blue-500/80"
        }`}
        title="Drag to resize (double-click to reset)"
      />
      {/* Title */}
      <div className="flex items-center pt-6 justify-center h-20">
        <h2 className="text-xl font-bold text-white">Gupshup</h2>
      </div>

      {/* Current User Info */}
      <div className="mb-6 text-center flex flex-col items-center">
        <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-gray-300 mb-2">
          {currentUser?.avatar ? (
            <img
              src={currentUser.avatar}
              alt="Avatar"
              className="w-full h-full object-cover"
              onError={(e) => {
                e.target.onerror = null;
                setCurrentUser((prev) => ({ ...prev, avatar: null }));
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-500 text-white text-2xl">
              👤
            </div>
          )}
        </div>
        <p className="font-semibold text-white">
          {currentUser?.name || "User"}
        </p>
        <p className="text-sm text-gray-500">{currentUser?.email}</p>
      </div>

      {/* Tabs */}
      <div className="space-y-2 mb-6">
        <button
          className={`w-full text-center p-2 rounded ${
            activeTab === "private"
              ? "bg-white/20 font-semibold text-white"
              : "bg-white/10 text-white"
          }`}
          onClick={() => toggleTab("private")}
        >
          🧑 Private Chat
        </button>
        <button
          className={`w-full text-center p-2 rounded ${
            activeTab === "group"
              ? "bg-white/20 font-semibold text-white"
              : "bg-white/10 text-white"
          }`}
          onClick={() => toggleTab("group")}
        >
          👥 Group Chat
        </button>
        <button
          className={`w-full text-center p-2 rounded ${
            activeTab === "settings"
              ? "bg-white/20 font-semibold text-white"
              : "bg-white/10 text-white"
          }`}
          onClick={() => toggleTab("settings")}
        >
          ⚙️ Settings
        </button>
      </div>

      {/* Chat lists / Settings */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {activeTab === "private" && (
          <div className="flex flex-col flex-1 overflow-hidden">
            <h3 className="text-sm font-bold mb-2 text-gray-400 text-center sticky top-0 z-10 py-2 bg-transparent">
              Private Chats
            </h3>
            <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar">
              {availableUsers.length === 0 ? (
                <p className="text-gray-500 text-sm text-center">
                  No users available
                </p>
              ) : (
                availableUsers.map((u) => {
                  const isSelected = selectedUserProp?.email === u.email;
                  return (
                    <button
                      key={u._id}
                      onClick={() => onSelectUser(u)}
                      className={`w-full text-left p-2 rounded flex items-center justify-between ${
                        isSelected
                          ? "bg-white/20 font-semibold text-white"
                          : "bg-white/10 text-white"
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-gray-300">
                          {u.avatar ? (
                            <img
                              src={u.avatar}
                              alt="Avatar"
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.target.onerror = null;
                                u.avatar = null;
                                setAvailableUsers((prev) =>
                                  prev.map((usr) =>
                                    usr.email === u.email
                                      ? { ...usr, avatar: null }
                                      : usr
                                  )
                                );
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gray-500 text-white">
                              👤
                            </div>
                          )}
                        </div>
                        <span>{u.name || u.email}</span>
                      </div>
                      {isUserOnline(u.email) && u.lastSeenVisible !== false && (
                        <span className="w-3 h-3 bg-green-500 rounded-full"></span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeTab === "group" && (
          <div className="flex flex-col flex-1 overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-gray-400 text-center flex-1">
                Groups
              </h3>
              <button
                onClick={() => setCreateGroupOpen(true)}
                className="bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded text-xs font-semibold"
                title="Create New Group"
              >
                + New
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar">
              {groups.length === 0 ? (
                <p className="text-gray-500 text-sm text-center">
                  No groups available
                </p>
              ) : (
                groups.map((g) => {
                  const isSelected = selectedUserProp?._id === g._id;
                  return (
                    <button
                      key={g._id}
                      onClick={() => onSelectUser(g)}
                      className={`w-full text-left p-2 rounded ${
                        isSelected
                          ? "bg-white/20 font-semibold text-white"
                          : "bg-white/10 text-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2 min-w-0">
                          <div className="w-7 h-7 rounded-full overflow-hidden border border-white/25 bg-white/10 flex items-center justify-center shrink-0">
                            {g.groupIcon ? (
                              <img
                                src={getAvatarUrl(g.groupIcon)}
                                alt={g.groupName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-xs">👥</span>
                            )}
                          </div>
                          <span className="truncate">{g.groupName}</span>
                        </div>
                        <span className="text-xs text-gray-400">
                          {g.participants?.length || 0}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeTab === "settings" && (
          <Settings
            user={currentUser}
            onProfileUpdated={(updatedUser) =>
              setCurrentUser((prev) => ({ ...prev, ...updatedUser }))
            }
          />
        )}
      </div>

      {/* Create Group Modal */}
      <CreateGroupModal
        isOpen={showCreateGroupModal}
        onClose={() => setCreateGroupOpen(false)}
        currentUser={currentUser}
        onGroupCreated={(newGroup) => {
          setGroups((prev) => [newGroup, ...prev]);
          setCreateGroupOpen(false);
        }}
      />
    </div>
  );
};

export default Sidebar;

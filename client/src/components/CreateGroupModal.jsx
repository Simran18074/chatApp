import { useState, useEffect } from "react";
import api from "../api";

const CreateGroupModal = ({ isOpen, onClose, currentUser, onGroupCreated }) => {
  const [groupName, setGroupName] = useState("");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");



  // Fetch available users when modal opens
  useEffect(() => {
    if (isOpen && currentUser) {
      fetchUsers();
    }
  }, [isOpen, currentUser]);

  const fetchUsers = async () => {
    try {
      const res = await api.get("/api/users", {
        params: { currentEmail: currentUser.email },
      });
      setAvailableUsers(res.data || []);
    } catch (err) {
      console.error("Failed to fetch users:", err);
      setError("Failed to load users");
    }
  };

  const toggleUserSelection = (user) => {
    setSelectedUsers((prev) => {
      const exists = prev.find((u) => u.email === user.email);
      if (exists) {
        return prev.filter((u) => u.email !== user.email);
      } else {
        return [...prev, user];
      }
    });
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      setError("Group name is required");
      return;
    }

    if (selectedUsers.length < 1) {
      setError("Please select at least 1 other member");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const participantEmails = [
        currentUser.email,
        ...selectedUsers.map((u) => u.email),
      ];

      const { data: newGroup } = await api.post("/api/groups", {
        groupName,
        participants: participantEmails,
        adminEmail: currentUser.email,
      });

      // Notify parent component
      if (onGroupCreated) {
        onGroupCreated(newGroup);
      }

      // Reset and close
      setGroupName("");
      setSelectedUsers([]);
      onClose();
    } catch (err) {
      console.error("Failed to create group:", err);
      setError(err.response?.data?.error || "Failed to create group");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setGroupName("");
    setSelectedUsers([]);
    setError("");
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white/10 backdrop-blur-2xl border border-white/25 rounded-2xl shadow-2xl w-full max-w-md p-6 text-white max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/15">
          <h2 className="text-xl font-bold text-white">👥 Create New Group</h2>
          <button
            type="button"
            onClick={handleClose}
            className="text-gray-300 hover:text-white text-xl leading-none px-2 py-1 rounded-lg hover:bg-white/15 transition"
            aria-label="Close create group modal"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="bg-red-500/20 border border-red-400/30 text-red-200 p-2.5 rounded-lg mb-4 text-sm">
            {error}
          </div>
        )}

        {/* Group Name Input */}
        <div className="mb-4">
          <label className="block text-gray-300 text-sm font-semibold mb-1.5">
            Group Name
          </label>
          <input
            type="text"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            className="w-full p-2.5 rounded-lg bg-white/10 text-white placeholder-gray-400 border border-white/20 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Enter group name"
          />
        </div>

        {/* User Selection */}
        <div className="mb-5 flex-1 overflow-hidden flex flex-col">
          <label className="block text-gray-300 text-sm font-semibold mb-1.5">
            Select Members ({selectedUsers.length} selected)
          </label>
          <div className="max-h-52 overflow-y-auto space-y-2 custom-scrollbar pr-1">
            {availableUsers.map((user) => {
              const isSelected = selectedUsers.some(
                (u) => u.email === user.email
              );
              return (
                <div
                  key={user._id}
                  onClick={() => toggleUserSelection(user)}
                  className={`p-2.5 rounded-xl cursor-pointer flex items-center justify-between border transition ${
                    isSelected
                      ? "bg-blue-600/40 border-blue-400"
                      : "bg-white/10 border-white/15 hover:bg-white/15"
                  }`}
                >
                  <span className="text-white text-sm">
                    {user.name || user.email}
                  </span>
                  {isSelected && <span className="text-blue-300 font-bold">✓</span>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-medium transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleCreateGroup}
            disabled={loading}
            className="flex-1 bg-blue-600/80 hover:bg-blue-600 border border-blue-400/40 text-white py-2 rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Creating..." : "Create Group"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateGroupModal;

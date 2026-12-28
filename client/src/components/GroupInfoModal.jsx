import { useEffect, useState } from "react";
import api from "../api";

const getAssetUrl = (path) => {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const normalized = path.replace(/\\/g, "/").replace(/^\/+/, "");
  return `/${normalized}`;
};

const GroupInfoModal = ({
  isOpen,
  onClose,
  group,
  currentUser,
  onGroupUpdated,
}) => {
  const [groupData, setGroupData] = useState(group);
  const [iconPreview, setIconPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [addingEmail, setAddingEmail] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!isOpen || !group?._id) return;
    setGroupData(group);
    setIconPreview(getAssetUrl(group.groupIcon));
    setNewGroupName(group.groupName || "");
    setIsRenaming(false);
    setShowAddMember(false);
    setFeedback(null);

    const fetchDetails = async () => {
      try {
        const res = await api.get(`/api/groups/${group._id}`);
        setGroupData(res.data);
        setIconPreview(getAssetUrl(res.data.groupIcon));
      } catch (err) {
        console.error("Failed to fetch group details:", err);
      }
    };
    fetchDetails();
  }, [isOpen, group]);

  const handleIconUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFeedback({ type: "error", text: "Please select a valid image file." });
      return;
    }

    setIconPreview(URL.createObjectURL(file));
    setFeedback(null);

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("groupIcon", file);

      const res = await api.put(`/api/groups/${groupData._id}/icon`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setGroupData(res.data);
      setIconPreview(getAssetUrl(res.data.groupIcon));
      if (onGroupUpdated) {
        onGroupUpdated(res.data);
      }
      setFeedback({ type: "success", text: "Group icon updated" });
    } catch (err) {
      console.error("Group icon upload failed:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Failed to update group icon.",
      });
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen || !groupData) return null;

  const adminId = groupData.admin?._id || groupData.admin;
  const adminEmail = groupData.admin?.email;
  const participants = groupData.participants || [];
  const isCurrentUserAdmin =
    (adminId && currentUser?._id && adminId === currentUser._id) ||
    (adminEmail && currentUser?.email && adminEmail === currentUser.email);

  const handleOpenAddMember = async () => {
    if (showAddMember) {
      setShowAddMember(false);
      return;
    }
    try {
      const res = await api.get("/api/users", {
        params: { currentEmail: currentUser?.email },
      });
      setAvailableUsers(res.data || []);
      setShowAddMember(true);
    } catch (err) {
      console.error("Failed to fetch users:", err);
      setFeedback({ type: "error", text: "Failed to load users." });
    }
  };

  const handleAddParticipant = async (user) => {
    try {
      setAddingEmail(user.email);
      setFeedback(null);
      const res = await api.post(`/api/groups/${groupData._id}/participants`, {
        userEmail: user.email,
        adminEmail: currentUser.email,
      });
      setGroupData(res.data);
      if (onGroupUpdated) {
        onGroupUpdated(res.data);
      }
      setFeedback({
        type: "success",
        text: `${user.name || user.email} added to group`,
      });
    } catch (err) {
      console.error("Failed to add participant:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Failed to add participant.",
      });
    } finally {
      setAddingEmail(null);
    }
  };

  const nonMembers = availableUsers.filter(
    (u) => !participants.some((p) => p.email === u.email)
  );

  const handleRenameGroup = async () => {
    const trimmed = newGroupName.trim();
    if (!trimmed) {
      setFeedback({ type: "error", text: "Group name cannot be empty." });
      return;
    }

    try {
      setRenaming(true);
      setFeedback(null);
      const res = await api.put(`/api/groups/${groupData._id}/rename`, {
        groupName: trimmed,
      });
      setGroupData(res.data);
      setIsRenaming(false);
      if (onGroupUpdated) {
        onGroupUpdated(res.data);
      }
      setFeedback({ type: "success", text: "Group renamed" });
    } catch (err) {
      console.error("Failed to rename group:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Failed to rename group.",
      });
    } finally {
      setRenaming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white/10 backdrop-blur-2xl border border-white/25 rounded-2xl shadow-2xl w-full max-w-md p-6 text-white max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-white/15">
          <h2 className="text-xl font-bold text-white">Group Info</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-300 hover:text-white text-xl leading-none px-2 py-1 rounded-lg hover:bg-white/15 transition"
            aria-label="Close group info"
          >
            ✕
          </button>
        </div>

        {/* Group Icon + Name */}
        <div className="flex flex-col items-center mb-5">
          <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-white/30 shadow-lg bg-white/10 flex items-center justify-center">
            {iconPreview ? (
              <img
                src={iconPreview}
                alt={groupData.groupName}
                className="w-full h-full object-cover"
                onError={() => setIconPreview(null)}
              />
            ) : (
              <span className="text-4xl">👥</span>
            )}
          </div>
          <label className="mt-3 text-sm text-blue-400 hover:text-blue-300 cursor-pointer font-medium transition">
            {uploading ? "Uploading..." : "Change Group Icon"}
            <input
              type="file"
              accept="image/*"
              onChange={handleIconUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
          {isRenaming ? (
            <div className="flex items-center gap-2 mt-2 w-full">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleRenameGroup();
                  if (e.key === "Escape") setIsRenaming(false);
                }}
                className="flex-1 bg-white/10 border border-white/25 rounded-lg px-2.5 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter group name"
                autoFocus
              />
              <button
                type="button"
                onClick={handleRenameGroup}
                disabled={renaming}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600/80 hover:bg-blue-600 text-xs font-medium text-white disabled:opacity-50"
              >
                {renaming ? "..." : "Save"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewGroupName(groupData.groupName || "");
                  setIsRenaming(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-gray-200"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 mt-2">
              <h3 className="text-lg font-bold text-white">
                {groupData.groupName}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setNewGroupName(groupData.groupName || "");
                  setIsRenaming(true);
                }}
                className="text-xs px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-gray-200 transition"
                title="Rename group"
              >
                ✏️ Rename
              </button>
            </div>
          )}
          <p className="text-xs text-gray-300">
            Group · {participants.length}{" "}
            {participants.length === 1 ? "member" : "members"}
          </p>
        </div>

        {feedback && (
          <div
            className={`p-2.5 rounded-lg text-sm mb-4 ${
              feedback.type === "error"
                ? "bg-red-500/20 text-red-200 border border-red-400/30"
                : "bg-green-500/20 text-green-200 border border-green-400/30"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Members List */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-300">
              Participants
            </p>
            {isCurrentUserAdmin && (
              <button
                type="button"
                onClick={handleOpenAddMember}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-blue-600/80 hover:bg-blue-600 border border-blue-400/40 text-white transition"
              >
                {showAddMember ? "Done" : "+ Add Participant"}
              </button>
            )}
          </div>

          {isCurrentUserAdmin && showAddMember && (
            <div className="mb-3 p-2.5 rounded-xl bg-white/10 border border-white/20 max-h-36 overflow-y-auto space-y-1.5 custom-scrollbar">
              {nonMembers.length === 0 ? (
                <p className="text-xs text-gray-300 text-center py-1">
                  All users are already in this group
                </p>
              ) : (
                nonMembers.map((user) => (
                  <div
                    key={user._id || user.email}
                    className="flex items-center justify-between p-1.5 rounded-lg bg-white/10 border border-white/15"
                  >
                    <span className="text-xs text-white truncate pr-2">
                      {user.name || user.email}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddParticipant(user)}
                      disabled={addingEmail === user.email}
                      className="shrink-0 text-xs px-2 py-0.5 rounded bg-green-600/80 hover:bg-green-600 text-white disabled:opacity-50"
                    >
                      {addingEmail === user.email ? "Adding..." : "Add"}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
          <div className="overflow-y-auto space-y-2 custom-scrollbar pr-1 max-h-60">
            {participants.map((member) => {
              const memberAvatar = getAssetUrl(member.avatar);
              const isAdmin =
                (adminId && member._id === adminId) ||
                (adminEmail && member.email === adminEmail);
              const isMe = member.email === currentUser?.email;

              return (
                <div
                  key={member._id || member.email}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white/10 border border-white/15"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full overflow-hidden border border-white/25 bg-white/10 flex items-center justify-center shrink-0">
                      {memberAvatar ? (
                        <img
                          src={memberAvatar}
                          alt={member.name || member.email}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-sm">👤</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {member.name || member.email}
                        {isMe && (
                          <span className="text-xs text-gray-300 font-normal ml-1">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-gray-300 truncate">
                        {member.email}
                      </p>
                    </div>
                  </div>

                  {isAdmin && (
                    <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-green-500/25 text-green-300 border border-green-400/30">
                      Group Admin
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GroupInfoModal;

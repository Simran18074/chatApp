import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import api from "../../api";
import LogoutButton from "../LogoutButton";
import { appBackgroundStyle } from "../../constants/background";

const ProfileSettings = ({ isOpen = true, onClose, onProfileUpdated }) => {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [avatar, setAvatar] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // ✅ Utility function to normalize avatar URL (uses Vite /uploads proxy)
  const getAvatarUrl = (avatarPath) => {
    if (!avatarPath) return null;
    if (avatarPath.startsWith("http")) return avatarPath;
    const normalized = avatarPath.replace(/\\/g, "/").replace(/^\/+/, "");
    return `/${normalized}`;
  };

  const handleClose = () => {
    setFeedback(null);
    if (onClose) {
      onClose();
    } else {
      navigate(-1);
    }
  };

  // Fetch current user when modal opens
  useEffect(() => {
    if (!isOpen) return;

    const fetchUser = async () => {
      try {
        const res = await api.get("/api/users/me", {
          withCredentials: true,
        });

        setName(res.data.name || "");
        setStatus(res.data.status || "");

        const avatarUrl = getAvatarUrl(res.data.avatar);
        setPreview(avatarUrl);
        setAvatar(null);

        localStorage.setItem(
          "user",
          JSON.stringify({ ...res.data, avatar: avatarUrl })
        );
      } catch (err) {
        console.error("Failed to fetch user", err);
      }
    };
    fetchUser();
  }, [isOpen]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFeedback({ type: "error", text: "Please select a valid image file." });
      return;
    }

    setFeedback(null);
    setAvatar(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      setFeedback(null);

      const formData = new FormData();
      formData.append("name", name);
      formData.append("status", status);
      if (avatar) formData.append("avatar", avatar);

      const res = await api.put("/api/users/settings", formData, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      });

      const updatedAvatar = getAvatarUrl(res.data.avatar);
      const updatedUser = { ...res.data, avatar: updatedAvatar };

      localStorage.setItem("user", JSON.stringify(updatedUser));
      setPreview(updatedAvatar);
      setAvatar(null);

      if (onProfileUpdated) {
        onProfileUpdated(updatedUser);
      }

      window.dispatchEvent(new Event("storage"));
      setFeedback({ type: "success", text: "Profile updated successfully" });
    } catch (err) {
      console.error("Update failed:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to update profile.",
      });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={handleClose}
    >
      <div
        className="border border-white/30 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-white"
        style={appBackgroundStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-black/35 backdrop-blur-md p-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-white/15">
          <h2 className="text-xl font-bold text-white">Profile</h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-white text-xl leading-none px-2 py-1 rounded-lg hover:bg-white/10 transition"
            aria-label="Close profile popup"
          >
            ✕
          </button>
        </div>

        <div className="space-y-5">
          {/* Avatar */}
          <div className="flex flex-col items-center">
            <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-white/30 shadow-lg bg-white/10 flex items-center justify-center">
              {preview ? (
                <img
                  src={preview}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                  onError={() => setPreview(null)}
                />
              ) : (
                <span className="text-4xl">👤</span>
              )}
            </div>
            <label className="mt-3 text-sm text-blue-400 hover:text-blue-300 cursor-pointer font-medium transition">
              Change Avatar
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {feedback && (
            <div
              className={`p-2.5 rounded-lg text-sm ${
                feedback.type === "error"
                  ? "bg-red-500/20 text-red-300 border border-red-500/30"
                  : "bg-green-500/20 text-green-300 border border-green-500/30"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-white/10 border border-white/20 rounded-lg p-2.5 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your name"
            />
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Status
            </label>
            <input
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full bg-white/10 border border-white/20 rounded-lg p-2.5 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Hey there! I am using ChatApp"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={loading}
              className={`${
                loading
                  ? "bg-gray-600 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700"
              } text-white px-4 py-2 rounded-lg flex-1 font-medium transition`}
            >
              {loading ? "Saving..." : "Save"}
            </button>
            <LogoutButton />
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileSettings;

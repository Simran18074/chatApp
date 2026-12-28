import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api";

const PrivacySettings = ({ isOpen = true, onClose }) => {
  const navigate = useNavigate();
  const [lastSeenVisible, setLastSeenVisible] = useState(true);
  const [showTypingIndicator, setShowTypingIndicator] = useState(true);
  const [profileVisibility, setProfileVisibility] = useState("everyone");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);

    const fetchPrivacy = async () => {
      try {
        const res = await api.get("/api/users/me", { withCredentials: true });
        setLastSeenVisible(res.data.lastSeenVisible !== false);
        setShowTypingIndicator(res.data.showTypingIndicator !== false);
        setProfileVisibility(res.data.profileVisibility || "everyone");
      } catch (err) {
        console.error("Failed to fetch privacy settings:", err);
      }
    };
    fetchPrivacy();
  }, [isOpen]);

  const handleClose = () => {
    setFeedback(null);
    if (onClose) {
      onClose();
    } else {
      navigate(-1);
    }
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      setFeedback(null);

      const res = await api.put(
        "/api/users/settings",
        {
          lastSeenVisible,
          showTypingIndicator,
          profileVisibility,
        },
        { withCredentials: true }
      );

      try {
        const stored = JSON.parse(localStorage.getItem("user") || "{}");
        localStorage.setItem(
          "user",
          JSON.stringify({
            ...stored,
            lastSeenVisible: res.data.lastSeenVisible,
            showTypingIndicator: res.data.showTypingIndicator,
            profileVisibility: res.data.profileVisibility,
          })
        );
      } catch {
        // ignore parse error
      }

      setFeedback({ type: "success", text: "Privacy settings updated" });
    } catch (err) {
      console.error(err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to update privacy settings.",
      });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={handleClose}
    >
      {/* Glassmorphism Modal Card */}
      <div
        className="bg-white/10 backdrop-blur-2xl border border-white/25 rounded-2xl shadow-2xl w-full max-w-md p-6 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-white/15">
          <div>
            <h2 className="text-xl font-bold text-white">🔒 Privacy</h2>
            <p className="text-xs text-gray-300 mt-0.5">
              Control what others can see about you
            </p>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-300 hover:text-white text-xl leading-none px-2 py-1 rounded-lg hover:bg-white/15 transition"
            aria-label="Close privacy popup"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4">
          {/* Online / Last Seen */}
          <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 border border-white/15 cursor-pointer hover:bg-white/15 transition">
            <div>
              <p className="text-sm font-semibold text-white">
                Online Status & Last Seen
              </p>
              <p className="text-xs text-gray-300">
                Show when you are online to other users
              </p>
            </div>
            <input
              type="checkbox"
              checked={lastSeenVisible}
              onChange={() => setLastSeenVisible((prev) => !prev)}
              className="w-4 h-4 accent-blue-500 cursor-pointer"
            />
          </label>

          {/* Typing Indicator */}
          <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 border border-white/15 cursor-pointer hover:bg-white/15 transition">
            <div>
              <p className="text-sm font-semibold text-white">
                Typing Indicators
              </p>
              <p className="text-xs text-gray-300">
                Let others see when you are typing
              </p>
            </div>
            <input
              type="checkbox"
              checked={showTypingIndicator}
              onChange={() => setShowTypingIndicator((prev) => !prev)}
              className="w-4 h-4 accent-blue-500 cursor-pointer"
            />
          </label>

          {/* Profile Visibility */}
          <div className="p-3 rounded-xl bg-white/10 border border-white/15">
            <p className="text-sm font-semibold text-white mb-1">
              Profile Photo & Status Visibility
            </p>
            <p className="text-xs text-gray-300 mb-2.5">
              Choose who can view your avatar and status
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: "everyone", label: "Everyone" },
                { value: "nobody", label: "Nobody" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setProfileVisibility(opt.value)}
                  className={`py-2 px-3 rounded-lg text-sm font-medium border transition ${
                    profileVisibility === opt.value
                      ? "bg-blue-600/70 border-blue-400 text-white"
                      : "bg-white/10 border-white/15 text-gray-200 hover:bg-white/15"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {feedback && (
            <div
              className={`p-2.5 rounded-lg text-sm ${
                feedback.type === "error"
                  ? "bg-red-500/20 text-red-200 border border-red-400/30"
                  : "bg-green-500/20 text-green-200 border border-green-400/30"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-medium transition"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={loading}
              className={`flex-1 px-4 py-2 rounded-lg font-medium transition text-white ${
                loading
                  ? "bg-gray-500/50 cursor-not-allowed"
                  : "bg-blue-600/80 hover:bg-blue-600 border border-blue-400/40"
              }`}
            >
              {loading ? "Saving..." : "Save Privacy"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacySettings;

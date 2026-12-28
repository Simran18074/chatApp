import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { THEMES } from "../../constants/background";

const getStoredTheme = () => {
  const saved = localStorage.getItem("appTheme");
  if (saved) return saved;
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    return THEMES.some((t) => t.id === user.theme) ? user.theme : "default";
  } catch {
    return "default";
  }
};

const ThemeSettings = ({ isOpen = true, onClose }) => {
  const navigate = useNavigate();
  const [selectedTheme, setSelectedTheme] = useState(getStoredTheme);
  const [initialTheme, setInitialTheme] = useState(getStoredTheme);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    const current = getStoredTheme();
    setSelectedTheme(current);
    setInitialTheme(current);
    setFeedback(null);
  }, [isOpen]);

  const applyPreview = (themeId) => {
    setSelectedTheme(themeId);
    localStorage.setItem("appTheme", themeId);
    window.dispatchEvent(new Event("theme-change"));
  };

  const handleClose = (revert = true) => {
    if (revert) {
      localStorage.setItem("appTheme", initialTheme);
      window.dispatchEvent(new Event("theme-change"));
    }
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

      await api.put(
        "/api/users/settings",
        { theme: selectedTheme },
        { withCredentials: true }
      );

      localStorage.setItem("appTheme", selectedTheme);
      try {
        const user = JSON.parse(localStorage.getItem("user") || "{}");
        localStorage.setItem(
          "user",
          JSON.stringify({ ...user, theme: selectedTheme })
        );
      } catch {
        // ignore parse errors
      }

      setInitialTheme(selectedTheme);
      window.dispatchEvent(new Event("theme-change"));
      setFeedback({ type: "success", text: "Theme updated successfully" });
    } catch (err) {
      console.error(err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to update theme.",
      });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={() => handleClose(true)}
    >
      {/* Glassmorphism Modal Card */}
      <div
        className="bg-white/10 backdrop-blur-2xl border border-white/25 rounded-2xl shadow-2xl w-full max-w-lg p-6 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-white/15">
          <div>
            <h2 className="text-xl font-bold text-white">🎨 Themes</h2>
            <p className="text-xs text-gray-300 mt-0.5">
              Click any theme to preview it live
            </p>
          </div>
          <button
            onClick={() => handleClose(true)}
            className="text-gray-300 hover:text-white text-xl leading-none px-2 py-1 rounded-lg hover:bg-white/15 transition"
            aria-label="Close theme popup"
          >
            ✕
          </button>
        </div>

        {/* Theme Grid */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          {THEMES.map((t) => {
            const isSelected = selectedTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => applyPreview(t.id)}
                className={`group text-left rounded-xl p-2.5 border transition backdrop-blur-md ${
                  isSelected
                    ? "bg-white/20 border-blue-400 ring-2 ring-blue-400/60"
                    : "bg-white/10 border-white/15 hover:bg-white/15 hover:border-white/30"
                }`}
              >
                <div
                  className="h-14 w-full rounded-lg mb-2 border border-white/20 relative overflow-hidden"
                  style={t.style}
                >
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 bg-blue-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow">
                      ✓
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-white">{t.name}</p>
                <p className="text-xs text-gray-300">{t.description}</p>
              </button>
            );
          })}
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

        {/* Actions */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleClose(true)}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-medium transition"
          >
            Cancel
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
            {loading ? "Saving..." : "Save Theme"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ThemeSettings;

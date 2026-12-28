import { useEffect } from "react";

const MediaPreviewModal = ({ media, onClose }) => {
  useEffect(() => {
    if (!media) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [media, onClose]);

  if (!media) return null;

  return (
    <div
      className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      {/* Top-right controls */}
      <div
        className="fixed top-4 right-4 flex items-center gap-2 z-50"
        onClick={(e) => e.stopPropagation()}
      >
        <a
          href={media.url}
          download={media.name || "media"}
          className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-medium backdrop-blur-md transition"
          title="Download"
        >
          ⬇ Download
        </a>
        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-lg flex items-center justify-center backdrop-blur-md transition"
          aria-label="Close media preview"
        >
          ✕
        </button>
      </div>

      {/* Fullscreen Media */}
      <div
        className="max-w-[95vw] max-h-[90vh] flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {media.type === "video" ? (
          <video
            src={media.url}
            controls
            autoPlay
            className="max-w-[95vw] max-h-[90vh] rounded-xl shadow-2xl border border-white/20"
          />
        ) : (
          <img
            src={media.url}
            alt={media.name || "Preview"}
            className="max-w-[95vw] max-h-[90vh] object-contain rounded-xl shadow-2xl border border-white/20"
          />
        )}
      </div>
    </div>
  );
};

export default MediaPreviewModal;

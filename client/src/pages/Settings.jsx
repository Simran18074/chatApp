import { useState } from "react";
import { Routes, Route } from "react-router-dom";
import ProfileSettings from "../components/settings/ProfileSettings";
import PrivacySettings from "../components/settings/PrivacySettings";
import ThemeSettings from "../components/settings/ThemeSettings";

const SettingsMenu = ({ onProfileUpdated }) => {
  const [showProfileModal, setShowProfileModal] = useState(
    () => localStorage.getItem("showProfileModal") === "true"
  );
  const [showPrivacyModal, setShowPrivacyModal] = useState(
    () => localStorage.getItem("showPrivacyModal") === "true"
  );
  const [showThemeModal, setShowThemeModal] = useState(
    () => localStorage.getItem("showThemeModal") === "true"
  );

  const setProfileOpen = (open) => {
    setShowProfileModal(open);
    if (open) localStorage.setItem("showProfileModal", "true");
    else localStorage.removeItem("showProfileModal");
  };

  const setPrivacyOpen = (open) => {
    setShowPrivacyModal(open);
    if (open) localStorage.setItem("showPrivacyModal", "true");
    else localStorage.removeItem("showPrivacyModal");
  };

  const setThemeOpen = (open) => {
    setShowThemeModal(open);
    if (open) localStorage.setItem("showThemeModal", "true");
    else localStorage.removeItem("showThemeModal");
  };

  const menuItems = [
    { label: "👤 Profile", action: () => setProfileOpen(true) },
    { label: "🔒 Privacy", action: () => setPrivacyOpen(true) },
    { label: "🎨 Theme", action: () => setThemeOpen(true) },
  ];

  return (
    <div className="flex flex-col h-full">
      <h3 className="text-sm font-bold mb-2 text-gray-400 text-center sticky top-0 z-10 py-2">
        Settings
      </h3>
      <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar px-1">
        {menuItems.map((item) => (
          <button
            key={item.label}
            onClick={item.action}
            className="w-full text-left p-2 rounded flex items-center justify-start bg-white/10 text-white hover:bg-white/20"
          >
            {item.label}
          </button>
        ))}
      </div>

      <ProfileSettings
        isOpen={showProfileModal}
        onClose={() => setProfileOpen(false)}
        onProfileUpdated={onProfileUpdated}
      />

      <PrivacySettings
        isOpen={showPrivacyModal}
        onClose={() => setPrivacyOpen(false)}
      />

      <ThemeSettings
        isOpen={showThemeModal}
        onClose={() => setThemeOpen(false)}
      />
    </div>
  );
};

const Settings = ({ onProfileUpdated }) => {
  return (
    <div className="flex flex-col h-full">
      <Routes>
        <Route
          path="/"
          element={<SettingsMenu onProfileUpdated={onProfileUpdated} />}
        />
        <Route
          path="profile"
          element={<ProfileSettings onProfileUpdated={onProfileUpdated} />}
        />
        <Route path="privacy" element={<PrivacySettings />} />
        <Route path="theme" element={<ThemeSettings />} />
      </Routes>
    </div>
  );
};

export default Settings;

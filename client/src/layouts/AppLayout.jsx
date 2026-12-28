import React, { useEffect, useState } from "react";
import { getThemeStyle } from "../constants/background";

const getInitialTheme = () => {
  const saved = localStorage.getItem("appTheme");
  if (saved) return saved;
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    return user.theme || "default";
  } catch {
    return "default";
  }
};

const AppLayout = ({ children }) => {
  const [themeId, setThemeId] = useState(getInitialTheme);

  useEffect(() => {
    const syncTheme = () => setThemeId(getInitialTheme());
    window.addEventListener("theme-change", syncTheme);
    window.addEventListener("storage", syncTheme);
    return () => {
      window.removeEventListener("theme-change", syncTheme);
      window.removeEventListener("storage", syncTheme);
    };
  }, []);

  return (
    <div
      className="min-h-screen flex transition-all duration-300"
      style={getThemeStyle(themeId)}
    >
      {children}
    </div>
  );
};

export default AppLayout;

import { useNavigate } from "react-router-dom";

const LogoutButton = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    // JWT token & persisted UI state remove karo
    localStorage.removeItem("token");
    localStorage.removeItem("selectedChat");
    localStorage.removeItem("sidebarActiveTab");
    localStorage.removeItem("showCreateGroupModal");
    localStorage.removeItem("showProfileModal");
    localStorage.removeItem("showPrivacyModal");
    localStorage.removeItem("showThemeModal");

    // Navigate to login page
    navigate("/login");
  };

  return (
    <button
      onClick={handleLogout}
      className="px-3 py-2 bg-red-600 text-white rounded hover:bg-red-700"
    >
      Logout
    </button>
  );
};

export default LogoutButton;

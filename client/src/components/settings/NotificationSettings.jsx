import { useState } from "react";
import api from "../../api";

const NotificationSettings = () => {
  const [notifications, setNotifications] = useState(true);

  const handleSave = async () => {
    try {
      await api.put(
        "/api/users/settings",
        {
          notifications,
        },
        { withCredentials: true }
      );

      alert("Notifications updated!");
    } catch (err) {
      console.error(err);
      alert("Update failed");
    }
  };

  return (
    <div className="space-y-4">
      <label className="flex items-center">
        <input
          type="checkbox"
          checked={notifications}
          onChange={() => setNotifications(!notifications)}
        />
        <span className="ml-2">Enable Notifications</span>
      </label>

      <button
        onClick={handleSave}
        className="bg-purple-600 text-white px-4 py-2 rounded"
      >
        Save
      </button>
    </div>
  );
};

export default NotificationSettings;

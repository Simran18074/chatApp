import { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import SignUp from "./components/auth/SignUp";
import Login from "./components/auth/Login";
import VerifyOtp from "./components/auth/VerifyOtp";
import SetName from "./components/auth/SetName";
import Chat from "./pages/Chat";
import Settings from "./pages/Settings"; 

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // ✅ Load user from localStorage
  useEffect(() => {
    console.log("Checking localStorage for user and token...");

    const storedUser = localStorage.getItem("user");
    const storedToken = localStorage.getItem("token");

    if (storedUser && storedToken) {
      try {
        setUser(JSON.parse(storedUser));
        setToken(storedToken);
        console.log("✅ User and token loaded successfully.");
      } catch (err) {
        console.error("❌ Error parsing user JSON:", err);
        setUser(null);
        setToken(null);
      }
    } else {
      setUser(null);
      setToken(null);
    }
    setLoading(false);
  }, []);

  if (loading) {
    return <div className="text-center text-white">Loading...</div>;
  }

  return (
    <Router>
      <Routes>
        {/* Default redirect */}
        <Route path="/" element={<Navigate to="/signup" />} />

        {/* Auth routes */}
        <Route path="/signup" element={<SignUp />} />
        <Route path="/verify-otp" element={<VerifyOtp setUser={setUser} setToken={setToken} />} />
        <Route
          path="/login"
          element={<Login setUser={setUser} setToken={setToken} />}
        />
        <Route path="/set-name" element={<SetName />} />

        {/* Protected Chat + Settings routes */}
        <Route
          path="/chat"
          element={
            user && token ? (
              <Chat currentUser={user} token={token} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/settings/*"
          element={
            user && token ? (
              <Settings currentUser={user} token={token} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
      </Routes>
    </Router>
  );
}

export default App;

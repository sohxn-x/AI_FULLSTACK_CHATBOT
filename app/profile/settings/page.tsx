"use client";

import { useState, useEffect } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged, User, updatePassword, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import Link from "next/link";

const colors = {
  bgPrimary: "#212121",
  bgTertiary: "#2f2f2f",
  bgHover: "#3a3a3a",
  border: "#3f3f3f",
  textPrimary: "#ececec",
  textSecondary: "#b4b4b4",
  textMuted: "#8e8e8e",
};

type SettingsTab = "general" | "security" | "data" | "about";

export default function SettingsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [theme, setTheme] = useState<"dark" | "light" | "system">("dark");
  const [language, setLanguage] = useState("en");
  const [chatHistoryEnabled, setChatHistoryEnabled] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    const savedTheme = localStorage.getItem("nano-theme") as "dark" | "light" | "system";
    const savedLanguage = localStorage.getItem("nano-language");
    const savedChatHistory = localStorage.getItem("nano-chat-history");

    if (savedTheme) setTheme(savedTheme);
    if (savedLanguage) setLanguage(savedLanguage);
    if (savedChatHistory !== null) setChatHistoryEnabled(savedChatHistory === "true");

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    localStorage.setItem("nano-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("nano-language", language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem("nano-chat-history", String(chatHistoryEnabled));
  }, [chatHistoryEnabled]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordError("All fields are required.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      return;
    }

    if (!auth.currentUser || !user?.email) {
      setPasswordError("User not authenticated.");
      return;
    }

    setPasswordLoading(true);

    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, newPassword);

      setPasswordSuccess("Password updated successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err: any) {
      switch (err.code) {
        case "auth/wrong-password":
          setPasswordError("Current password is incorrect.");
          break;
        case "auth/weak-password":
          setPasswordError("New password is too weak.");
          break;
        default:
          setPasswordError("Failed to update password. Please try again.");
      }
    } finally {
      setPasswordLoading(false);
    }
  };

  const tabs = [
    { id: "general" as SettingsTab, label: "General", icon: "⚙️" },
    { id: "security" as SettingsTab, label: "Security", icon: "🔒" },
    { id: "data" as SettingsTab, label: "Data Controls", icon: "📊" },
    { id: "about" as SettingsTab, label: "About", icon: "ℹ️" },
  ];

  const inputStyle: React.CSSProperties = {
    width: "100%",
    backgroundColor: colors.bgPrimary,
    border: `1px solid ${colors.border}`,
    borderRadius: "12px",
    padding: "12px 16px",
    fontSize: "15px",
    color: colors.textPrimary,
    outline: "none",
  };

  return (
    <div style={{ minHeight: "100vh", backgroundColor: colors.bgPrimary, color: "white" }}>
      {/* Header */}
      <header style={{ borderBottom: `1px solid ${colors.border}` }}>
        <div
          style={{
            maxWidth: "1024px",
            margin: "0 auto",
            padding: "16px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Link
            href="/chat"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              color: colors.textSecondary,
              textDecoration: "none",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            Back to Chat
          </Link>
          <h1 style={{ fontSize: "18px", fontWeight: 500 }}>Settings</h1>
          <div style={{ width: "100px" }} />
        </div>
      </header>

      {/* Main Content */}
      <main style={{ maxWidth: "1024px", margin: "0 auto", padding: "32px 24px" }}>
        <div style={{ display: "flex", gap: "32px" }}>
          {/* Sidebar */}
          <nav style={{ width: "220px", flexShrink: 0 }}>
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {tabs.map((tab) => (
                <li key={tab.id} style={{ marginBottom: "4px" }}>
                  <button
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "12px 16px",
                      borderRadius: "12px",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "14px",
                      fontWeight: 500,
                      backgroundColor: activeTab === tab.id ? colors.bgTertiary : "transparent",
                      color: activeTab === tab.id ? "white" : colors.textMuted,
                    }}
                  >
                    <span>{tab.icon}</span>
                    {tab.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Content */}
          <div style={{ flex: 1 }}>
            {/* General */}
            {activeTab === "general" && (
              <div>
                <h2 style={{ fontSize: "20px", fontWeight: 600, marginBottom: "24px" }}>General Settings</h2>

                {/* Theme */}
                <div style={{ backgroundColor: colors.bgTertiary, borderRadius: "16px", padding: "24px", marginBottom: "16px" }}>
                  <h3 style={{ fontSize: "16px", fontWeight: 500, marginBottom: "4px" }}>Theme</h3>
                  <p style={{ fontSize: "14px", color: colors.textMuted, marginBottom: "16px" }}>
                    Choose how Nano looks to you
                  </p>
                  <div style={{ display: "flex", gap: "12px" }}>
                    {(["dark", "light", "system"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTheme(t)}
                        style={{
                          padding: "8px 16px",
                          borderRadius: "12px",
                          border: "none",
                          fontSize: "14px",
                          fontWeight: 500,
                          cursor: "pointer",
                          backgroundColor: theme === t ? "white" : colors.border,
                          color: theme === t ? "black" : colors.textPrimary,
                        }}
                      >
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Language */}
                <div style={{ backgroundColor: colors.bgTertiary, borderRadius: "16px", padding: "24px", marginBottom: "16px" }}>
                  <h3 style={{ fontSize: "16px", fontWeight: 500, marginBottom: "4px" }}>Language</h3>
                  <p style={{ fontSize: "14px", color: colors.textMuted, marginBottom: "16px" }}>
                    Select your preferred language
                  </p>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    style={{
                      ...inputStyle,
                      maxWidth: "200px",
                      cursor: "pointer",
                    }}
                  >
                    <option value="en">English</option>
                    <option value="es">Español</option>
                    <option value="fr">Français</option>
                    <option value="de">Deutsch</option>
                    <option value="ja">日本語</option>
                  </select>
                </div>

                {/* Chat History Toggle */}
                <div style={{ backgroundColor: colors.bgTertiary, borderRadius: "16px", padding: "24px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                      <h3 style={{ fontSize: "16px", fontWeight: 500, marginBottom: "4px" }}>Chat History</h3>
                      <p style={{ fontSize: "14px", color: colors.textMuted }}>
                        Save your chat history for future reference
                      </p>
                    </div>
                    <button
                      onClick={() => setChatHistoryEnabled(!chatHistoryEnabled)}
                      style={{
                        width: "48px",
                        height: "28px",
                        borderRadius: "14px",
                        border: "none",
                        cursor: "pointer",
                        backgroundColor: chatHistoryEnabled ? "#8b5cf6" : colors.border,
                        position: "relative",
                        transition: "background-color 0.2s",
                      }}
                    >
                      <span
                        style={{
                          position: "absolute",
                          top: "4px",
                          left: chatHistoryEnabled ? "24px" : "4px",
                          width: "20px",
                          height: "20px",
                          borderRadius: "50%",
                          backgroundColor: "white",
                          transition: "left 0.2s",
                        }}
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Security */}
            {activeTab === "security" && (
              <div>
                <h2 style={{ fontSize: "20px", fontWeight: 600, marginBottom: "24px" }}>Security</h2>

                {/* Change Password */}
                <div style={{ backgroundColor: colors.bgTertiary, borderRadius: "16px", padding: "24px", marginBottom: "16px" }}>
                  <h3 style={{ fontSize: "16px", fontWeight: 500, marginBottom: "4px" }}>Change Password</h3>
                  <p style={{ fontSize: "14px", color: colors.textMuted, marginBottom: "24px" }}>
                    Update your password to keep your account secure
                  </p>

                  {passwordError && (
                    <div
                      style={{
                        marginBottom: "16px",
                        padding: "12px 16px",
                        borderRadius: "12px",
                        backgroundColor: "rgba(239, 68, 68, 0.1)",
                        border: "1px solid rgba(239, 68, 68, 0.3)",
                        color: "#f87171",
                        fontSize: "14px",
                      }}
                    >
                      {passwordError}
                    </div>
                  )}

                  {passwordSuccess && (
                    <div
                      style={{
                        marginBottom: "16px",
                        padding: "12px 16px",
                        borderRadius: "12px",
                        backgroundColor: "rgba(34, 197, 94, 0.1)",
                        border: "1px solid rgba(34, 197, 94, 0.3)",
                        color: "#4ade80",
                        fontSize: "14px",
                      }}
                    >
                      {passwordSuccess}
                    </div>
                  )}

                  <form onSubmit={handleChangePassword}>
                    <div style={{ marginBottom: "16px" }}>
                      <label style={{ display: "block", fontSize: "14px", fontWeight: 500, color: colors.textPrimary, marginBottom: "8px" }}>
                        Current Password
                      </label>
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        style={inputStyle}
                      />
                    </div>

                    <div style={{ marginBottom: "16px" }}>
                      <label style={{ display: "block", fontSize: "14px", fontWeight: 500, color: colors.textPrimary, marginBottom: "8px" }}>
                        New Password
                      </label>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        style={inputStyle}
                      />
                    </div>

                    <div style={{ marginBottom: "24px" }}>
                      <label style={{ display: "block", fontSize: "14px", fontWeight: 500, color: colors.textPrimary, marginBottom: "8px" }}>
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="••••••••"
                        style={inputStyle}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={passwordLoading}
                      style={{
                        padding: "12px 24px",
                        backgroundColor: passwordLoading ? "#676767" : "white",
                        color: passwordLoading ? "#424242" : "black",
                        border: "none",
                        borderRadius: "12px",
                        fontSize: "14px",
                        fontWeight: 500,
                        cursor: passwordLoading ? "not-allowed" : "pointer",
                      }}
                    >
                      {passwordLoading ? "Updating..." : "Update Password"}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* Data Controls */}
            {activeTab === "data" && (
              <div>
                <h2 style={{ fontSize: "20px", fontWeight: 600, marginBottom: "24px" }}>Data Controls</h2>

                {/* Export Data */}
                <div style={{ backgroundColor: colors.bgTertiary, borderRadius: "16px", padding: "24px", marginBottom: "16px" }}>
                  <h3 style={{ fontSize: "16px", fontWeight: 500, marginBottom: "4px" }}>Export Your Data</h3>
                  <p style={{ fontSize: "14px", color: colors.textMuted, marginBottom: "16px" }}>
                    Download a copy of your data including chat history and settings
                  </p>
                  <button
                    style={{
                      padding: "10px 16px",
                      backgroundColor: colors.border,
                      color: colors.textPrimary,
                      border: "none",
                      borderRadius: "12px",
                      fontSize: "14px",
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    Export Data
                  </button>
                </div>

                {/* Clear Chat History */}
                <div style={{ backgroundColor: colors.bgTertiary, borderRadius: "16px", padding: "24px", marginBottom: "16px" }}>
                  <h3 style={{ fontSize: "16px", fontWeight: 500, marginBottom: "4px" }}>Clear Chat History</h3>
                  <p style={{ fontSize: "14px", color: colors.textMuted, marginBottom: "16px" }}>
                    Permanently delete all your chat history. This action cannot be undone.
                  </p>
                  <button
                    style={{
                      padding: "10px 16px",
                      backgroundColor: "rgba(220, 38, 38, 0.2)",
                      color: "#f87171",
                      border: "1px solid rgba(220, 38, 38, 0.5)",
                      borderRadius: "12px",
                      fontSize: "14px",
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    Clear All Chats
                  </button>
                </div>

                {/* Delete Account */}
                <div
                  style={{
                    backgroundColor: colors.bgTertiary,
                    borderRadius: "16px",
                    padding: "24px",
                    border: "1px solid rgba(127, 29, 29, 0.3)",
                  }}
                >
                  <h3 style={{ fontSize: "16px", fontWeight: 500, marginBottom: "4px", color: "#f87171" }}>
                    Delete Account
                  </h3>
                  <p style={{ fontSize: "14px", color: colors.textMuted, marginBottom: "16px" }}>
                    Permanently delete your account and all associated data. This action cannot be undone.
                  </p>
                  <button
                    style={{
                      padding: "10px 16px",
                      backgroundColor: "rgba(220, 38, 38, 0.2)",
                      color: "#f87171",
                      border: "1px solid rgba(220, 38, 38, 0.5)",
                      borderRadius: "12px",
                      fontSize: "14px",
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    Delete Account
                  </button>
                </div>
              </div>
            )}

            {/* About */}
            {activeTab === "about" && (
              <div>
                <h2 style={{ fontSize: "20px", fontWeight: 600, marginBottom: "24px" }}>About Nano</h2>

                <div style={{ backgroundColor: colors.bgTertiary, borderRadius: "16px", padding: "24px", marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "24px" }}>
                    <div
                      style={{
                        width: "64px",
                        height: "64px",
                        borderRadius: "16px",
                        backgroundColor: "white",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="black">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
                      </svg>
                    </div>
                    <div>
                      <h3 style={{ fontSize: "18px", fontWeight: 600 }}>Nano</h3>
                      <p style={{ fontSize: "14px", color: colors.textMuted }}>Version 1.0.0</p>
                    </div>
                  </div>

                  <div style={{ borderTop: `1px solid ${colors.border}`, paddingTop: "16px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderBottom: `1px solid ${colors.border}` }}>
                      <span style={{ color: colors.textMuted }}>Build</span>
                      <span style={{ color: colors.textPrimary }}>2024.01.28</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderBottom: `1px solid ${colors.border}` }}>
                      <span style={{ color: colors.textMuted }}>Model</span>
                      <span style={{ color: colors.textPrimary }}>Nano AI (Phi3)</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0" }}>
                      <span style={{ color: colors.textMuted }}>Environment</span>
                      <span style={{ color: colors.textPrimary }}>Production</span>
                    </div>
                  </div>
                </div>

                {/* Links */}
                <div style={{ backgroundColor: colors.bgTertiary, borderRadius: "16px", padding: "24px" }}>
                  <h3 style={{ fontSize: "16px", fontWeight: 500, marginBottom: "16px" }}>Legal</h3>
                  {["Terms of Service", "Privacy Policy", "Open Source Licenses"].map((item) => (
                    <Link
                      key={item}
                      href="#"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "12px 0",
                        color: colors.textPrimary,
                        textDecoration: "none",
                        borderBottom: `1px solid ${colors.border}`,
                      }}
                    >
                      <span>{item}</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.textMuted} strokeWidth="2">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <style jsx global>{`
        ::placeholder { color: ${colors.textMuted}; }
        select option { background-color: ${colors.bgTertiary}; color: ${colors.textPrimary}; }
      `}</style>
    </div>
  );
}
"use client";

import { useState, useEffect } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged, User, updateProfile } from "firebase/auth";
import Link from "next/link";

const colors = {
  bgPrimary: "#212121",
  bgTertiary: "#2f2f2f",
  border: "#3f3f3f",
  textPrimary: "#ececec",
  textSecondary: "#b4b4b4",
  textMuted: "#8e8e8e",
};

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setDisplayName(currentUser?.displayName || "");
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleSave = async () => {
    if (!auth.currentUser) return;

    setSaving(true);
    try {
      await updateProfile(auth.currentUser, { displayName });
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating profile:", error);
    } finally {
      setSaving(false);
    }
  };

  const getInitial = () => {
    if (user?.displayName) return user.displayName.charAt(0).toUpperCase();
    if (user?.email) return user.email.charAt(0).toUpperCase();
    return "U";
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.bgPrimary,
        }}
      >
        <div
          style={{
            width: "32px",
            height: "32px",
            border: "2px solid white",
            borderTopColor: "transparent",
            borderRadius: "50%",
            animation: "spin 1s linear infinite",
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", backgroundColor: colors.bgPrimary, color: "white" }}>
      {/* Header */}
      <header style={{ borderBottom: `1px solid ${colors.border}` }}>
        <div
          style={{
            maxWidth: "896px",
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
          <h1 style={{ fontSize: "18px", fontWeight: 500 }}>Profile</h1>
          <div style={{ width: "100px" }} />
        </div>
      </header>

      {/* Main Content */}
      <main style={{ maxWidth: "896px", margin: "0 auto", padding: "40px 24px" }}>
        {/* Profile Card */}
        <div style={{ backgroundColor: colors.bgTertiary, borderRadius: "16px", padding: "32px" }}>
          {/* Avatar Section */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: "32px" }}>
            <div
              style={{
                width: "96px",
                height: "96px",
                borderRadius: "50%",
                background: "linear-gradient(135deg, #8b5cf6, #ec4899)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "white",
                fontSize: "36px",
                fontWeight: 600,
                marginBottom: "16px",
              }}
            >
              {getInitial()}
            </div>
            <button
              style={{
                fontSize: "14px",
                color: "#a78bfa",
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
            >
              Change avatar
            </button>
          </div>

          {/* Profile Info */}
          <div>
            {/* Display Name */}
            <div style={{ borderBottom: `1px solid ${colors.border}`, paddingBottom: "24px", marginBottom: "24px" }}>
              <label style={{ display: "block", fontSize: "14px", color: colors.textMuted, marginBottom: "8px" }}>
                Display Name
              </label>
              {isEditing ? (
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    style={{
                      flex: 1,
                      backgroundColor: colors.bgPrimary,
                      border: `1px solid ${colors.border}`,
                      borderRadius: "8px",
                      padding: "10px 16px",
                      color: colors.textPrimary,
                      fontSize: "16px",
                      outline: "none",
                    }}
                    placeholder="Enter your name"
                  />
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    style={{
                      padding: "10px 16px",
                      backgroundColor: "#8b5cf6",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      fontSize: "14px",
                      fontWeight: 500,
                      cursor: saving ? "not-allowed" : "pointer",
                      opacity: saving ? 0.5 : 1,
                    }}
                  >
                    {saving ? "Saving..." : "Save"}
                  </button>
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      setDisplayName(user?.displayName || "");
                    }}
                    style={{
                      padding: "10px 16px",
                      backgroundColor: colors.border,
                      color: colors.textPrimary,
                      border: "none",
                      borderRadius: "8px",
                      fontSize: "14px",
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "18px", color: colors.textPrimary }}>
                    {user?.displayName || "Not set"}
                  </span>
                  <button
                    onClick={() => setIsEditing(true)}
                    style={{
                      fontSize: "14px",
                      color: "#a78bfa",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                    }}
                  >
                    Edit
                  </button>
                </div>
              )}
            </div>

            {/* Email */}
            <div style={{ borderBottom: `1px solid ${colors.border}`, paddingBottom: "24px", marginBottom: "24px" }}>
              <label style={{ display: "block", fontSize: "14px", color: colors.textMuted, marginBottom: "8px" }}>
                Email Address
              </label>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "18px", color: colors.textPrimary }}>{user?.email}</span>
                <span
                  style={{
                    fontSize: "12px",
                    color: colors.textMuted,
                    backgroundColor: colors.border,
                    padding: "4px 8px",
                    borderRadius: "4px",
                  }}
                >
                  Verified
                </span>
              </div>
            </div>

            {/* Member Since */}
            <div>
              <label style={{ display: "block", fontSize: "14px", color: colors.textMuted, marginBottom: "8px" }}>
                Member Since
              </label>
              <span style={{ fontSize: "18px", color: colors.textPrimary }}>
                {auth.currentUser?.metadata.creationTime
                  ? new Date(auth.currentUser.metadata.creationTime).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "Unknown"}
              </span>
            </div>
          </div>
        </div>

        {/* Danger Zone */}
        <div
          style={{
            marginTop: "32px",
            backgroundColor: colors.bgTertiary,
            borderRadius: "16px",
            padding: "32px",
            border: "1px solid rgba(127, 29, 29, 0.3)",
          }}
        >
          <h2 style={{ fontSize: "18px", fontWeight: 500, color: "#f87171", marginBottom: "16px" }}>
            Danger Zone
          </h2>
          <p style={{ fontSize: "14px", color: colors.textMuted, marginBottom: "16px" }}>
            Once you delete your account, there is no going back. Please be certain.
          </p>
          <button
            style={{
              padding: "10px 16px",
              backgroundColor: "rgba(220, 38, 38, 0.2)",
              color: "#f87171",
              border: "1px solid rgba(220, 38, 38, 0.5)",
              borderRadius: "8px",
              fontSize: "14px",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Delete Account
          </button>
        </div>
      </main>

      <style jsx global>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
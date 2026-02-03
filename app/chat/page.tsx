"use client";
import { useState, useEffect, useRef } from "react";
import { signOut, onAuthStateChanged, User } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import ProfileDropdown from "@/components/ProfileDropdown";
import ThemeToggle from "@/components/ThemeToggle";
import { themeColors, useTheme } from "@/context/ThemeContext";
import Link from "next/link";

type Message = {
  role: "user" | "assistant";
  content: string;
  error?: boolean;
};

type Chat = {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export default function ChatPage() {
  const { actualTheme } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [streamingContent, setStreamingContent] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  // Load chats from Firestore
  useEffect(() => {
    if (!user) return;

    const chatsRef = collection(db, "users", user.uid, "chats");
    const q = query(chatsRef, orderBy("updatedAt", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chatList: Chat[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Chat[];
      setChats(chatList);
    });

    return () => unsubscribe();
  }, [user]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  // Focus edit input when editing
  useEffect(() => {
    if (editingChatId && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingChatId]);

  // Generate chat title from first message
  const generateTitle = (message: string) => {
    const maxLength = 30;
    if (message.length <= maxLength) return message;
    return message.substring(0, maxLength) + "...";
  };

  // Filter chats based on search query
  const filteredChats = chats.filter((chat) =>
    chat.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    chat.messages?.some((msg) =>
      msg.content.toLowerCase().includes(searchQuery.toLowerCase())
    )
  );

  // Group chats by date
  const groupChatsByDate = (chats: Chat[]) => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const lastWeek = new Date(today);
    lastWeek.setDate(lastWeek.getDate() - 7);

    const groups: { [key: string]: Chat[] } = {
      Today: [],
      Yesterday: [],
      "Previous 7 Days": [],
      Older: [],
    };

    chats.forEach((chat) => {
      const chatDate = chat.updatedAt?.toDate?.() || new Date();

      if (chatDate.toDateString() === today.toDateString()) {
        groups["Today"].push(chat);
      } else if (chatDate.toDateString() === yesterday.toDateString()) {
        groups["Yesterday"].push(chat);
      } else if (chatDate > lastWeek) {
        groups["Previous 7 Days"].push(chat);
      } else {
        groups["Older"].push(chat);
      }
    });

    return groups;
  };

  // Create new chat
  const handleNewChat = () => {
    setCurrentChatId(null);
    setMessages([]);
    setStreamingContent("");
  };

  // Load existing chat
  const loadChat = (chat: Chat) => {
    setCurrentChatId(chat.id);
    setMessages(chat.messages || []);
    setStreamingContent("");
  };

  // Delete chat
  const deleteChat = async (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;

    try {
      await deleteDoc(doc(db, "users", user.uid, "chats", chatId));
      if (currentChatId === chatId) {
        handleNewChat();
      }
    } catch (error) {
      console.error("Error deleting chat:", error);
    }
  };

  // Start editing chat title
  const startEditingChat = (chat: Chat, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(chat.id);
    setEditingTitle(chat.title);
  };

  // Save edited chat title
  const saveEditedTitle = async (chatId: string) => {
    if (!user || !editingTitle.trim()) {
      setEditingChatId(null);
      return;
    }

    try {
      await updateDoc(doc(db, "users", user.uid, "chats", chatId), {
        title: editingTitle.trim(),
      });
    } catch (error) {
      console.error("Error updating chat title:", error);
    }

    setEditingChatId(null);
  };

  // Send message with streaming
  const handleSend = async (retryMessage?: string) => {
    const messageToSend = retryMessage || input.trim();
    if (!messageToSend || isLoading || !user) return;

    if (!retryMessage) {
      setInput("");
    }

    // Remove error message if retrying
    const cleanedMessages = messages.filter((msg) => !msg.error);

    const newMessages: Message[] = retryMessage
      ? cleanedMessages
      : [...cleanedMessages, { role: "user", content: messageToSend }];

    if (!retryMessage) {
      setMessages(newMessages);
    }

    setIsLoading(true);
    setStreamingContent("");

    let fullResponse = "";

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: messageToSend,
          history: newMessages.slice(0, -1),
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to connect to AI");
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("No response stream");
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n").filter((line) => line.startsWith("data: "));

        for (const line of lines) {
          const data = line.slice(6);
          if (data === "[DONE]") continue;

          try {
            const json = JSON.parse(data);
            if (json.content) {
              fullResponse += json.content;
              setStreamingContent(fullResponse);
            }
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }

      // Finalize message
      const assistantMessage: Message = { role: "assistant", content: fullResponse };
      const updatedMessages = [...newMessages, assistantMessage];
      setMessages(updatedMessages);
      setStreamingContent("");

      // Save to Firestore
      const chatsRef = collection(db, "users", user.uid, "chats");

      if (currentChatId) {
        await updateDoc(doc(db, "users", user.uid, "chats", currentChatId), {
          messages: updatedMessages,
          updatedAt: serverTimestamp(),
        });
      } else {
        const newChatRef = await addDoc(chatsRef, {
          title: generateTitle(messageToSend),
          messages: updatedMessages,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCurrentChatId(newChatRef.id);
      }
    } catch (error) {
      console.error("Chat error:", error);
      setStreamingContent("");
      setMessages((prev) => [
        ...prev.filter((msg) => !msg.error),
        {
          role: "assistant",
          content: "Sorry, I couldn't connect to the AI. Please make sure Ollama is running.",
          error: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Retry failed message
  const handleRetry = () => {
    const lastUserMessage = [...messages].reverse().find((msg) => msg.role === "user");
    if (lastUserMessage) {
      handleSend(lastUserMessage.content);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    document.cookie = "token=; Max-Age=0; path=/;";
    window.location.href = "/login";
  };

  const chatGroups = groupChatsByDate(filteredChats);

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        backgroundImage: `
          linear-gradient(rgba(0, 0, 0, ${actualTheme === 'dark' ? '0.3' : '0.1'}), rgba(0, 0, 0, ${actualTheme === 'dark' ? '0.3' : '0.1'})),
          url('/cityscape-bg.png')
        `,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundAttachment: "fixed",
        color: themeColors.textPrimary,
        overflow: "hidden",
      }}
    >
      {/* Sidebar */}
      <aside
        style={{
          width: sidebarOpen ? "260px" : "0px",
          minWidth: sidebarOpen ? "260px" : "0px",
          backgroundColor: themeColors.bgSecondaryTransparent,
          backdropFilter: "blur(10px)",
          display: "flex",
          flexDirection: "column",
          transition: "all 0.3s ease",
          overflow: "hidden",
        }}
      >
        {/* Sidebar Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "8px",
            height: "56px",
          }}
        >
          <button
            onClick={() => setSidebarOpen(false)}
            style={{
              padding: "8px",
              borderRadius: "8px",
              backgroundColor: "transparent",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgTertiary)}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
            title="Close sidebar"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={themeColors.textSecondary} strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M9 3v18" />
            </svg>
          </button>
          <button
            onClick={handleNewChat}
            style={{
              padding: "8px",
              borderRadius: "8px",
              backgroundColor: "transparent",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgTertiary)}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
            title="New chat"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={themeColors.textSecondary} strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>

        {/* Search Input */}
        <div style={{ padding: "8px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 12px",
              borderRadius: "8px",
              backgroundColor: themeColors.bgTertiary,
              border: `1px solid ${themeColors.border}`,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={themeColors.textMuted} strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats..."
              style={{
                flex: 1,
                backgroundColor: "transparent",
                border: "none",
                outline: "none",
                color: themeColors.textPrimary,
                fontSize: "14px",
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                style={{
                  padding: "2px",
                  backgroundColor: "transparent",
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={themeColors.textMuted} strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Chat History */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 8px" }}>
          {Object.entries(chatGroups).map(([group, groupChats]) =>
            groupChats.length > 0 ? (
              <div key={group} style={{ marginBottom: "16px" }}>
                <div
                  style={{
                    fontSize: "12px",
                    color: themeColors.textMuted,
                    padding: "8px 12px",
                    fontWeight: 500,
                  }}
                >
                  {group}
                </div>
                {groupChats.map((chat) => (
                  <div
                    key={chat.id}
                    onClick={() => !editingChatId && loadChat(chat)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      cursor: editingChatId === chat.id ? "default" : "pointer",
                      backgroundColor: currentChatId === chat.id ? themeColors.bgTertiary : "transparent",
                      marginBottom: "2px",
                      transition: "background-color 0.15s",
                    }}
                    onMouseEnter={(e) => {
                      if (currentChatId !== chat.id) {
                        e.currentTarget.style.backgroundColor = themeColors.bgHover;
                      }
                      const actions = e.currentTarget.querySelector(".chat-actions") as HTMLElement;
                      if (actions) actions.style.opacity = "1";
                    }}
                    onMouseLeave={(e) => {
                      if (currentChatId !== chat.id) {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }
                      const actions = e.currentTarget.querySelector(".chat-actions") as HTMLElement;
                      if (actions && editingChatId !== chat.id) actions.style.opacity = "0";
                    }}
                  >
                    {editingChatId === chat.id ? (
                      <input
                        ref={editInputRef}
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onBlur={() => saveEditedTitle(chat.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEditedTitle(chat.id);
                          if (e.key === "Escape") setEditingChatId(null);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          flex: 1,
                          backgroundColor: themeColors.bgPrimary,
                          border: `1px solid ${themeColors.border}`,
                          borderRadius: "4px",
                          padding: "4px 8px",
                          color: themeColors.textPrimary,
                          fontSize: "14px",
                          outline: "none",
                        }}
                      />
                    ) : (
                      <>
                        <span
                          style={{
                            fontSize: "14px",
                            color: themeColors.textPrimary,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            flex: 1,
                          }}
                        >
                          {chat.title}
                        </span>
                        <div
                          className="chat-actions"
                          style={{
                            display: "flex",
                            gap: "4px",
                            opacity: 0,
                            transition: "opacity 0.15s",
                          }}
                        >
                          <button
                            onClick={(e) => startEditingChat(chat, e)}
                            style={{
                              padding: "4px",
                              borderRadius: "4px",
                              backgroundColor: "transparent",
                              border: "none",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgHover)}
                            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                            title="Rename chat"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={themeColors.textSecondary} strokeWidth="2">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                          <button
                            onClick={(e) => deleteChat(chat.id, e)}
                            style={{
                              padding: "4px",
                              borderRadius: "4px",
                              backgroundColor: "transparent",
                              border: "none",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "rgba(248, 113, 113, 0.2)")}
                            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                            title="Delete chat"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            ) : null
          )}

          {filteredChats.length === 0 && (
            <div style={{ padding: "12px", fontSize: "14px", color: themeColors.textMuted, textAlign: "center" }}>
              {searchQuery ? "No chats found" : "No chats yet"}
            </div>
          )}
        </div>

        {/* Logout */}
        <div style={{ padding: "8px", borderTop: `1px solid ${themeColors.bgTertiary}` }}>
          <button
            onClick={handleLogout}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "10px 12px",
              borderRadius: "8px",
              backgroundColor: "transparent",
              border: "none",
              cursor: "pointer",
              fontSize: "14px",
              color: themeColors.textPrimary,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgTertiary)}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={themeColors.textSecondary} strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <main
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
          backgroundColor: "transparent",
        }}
      >
        {/* Top Bar */}
        <div
          style={{
            height: "56px",
            display: "flex",
            alignItems: "center",
            padding: "0 16px",
            gap: "8px",
            borderBottom: `1px solid ${themeColors.bgTertiary}`,
          }}
        >
          {!sidebarOpen && (
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <button
                onClick={() => setSidebarOpen(true)}
                style={{
                  padding: "8px",
                  borderRadius: "8px",
                  backgroundColor: "transparent",
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgTertiary)}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={themeColors.textSecondary} strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M9 3v18" />
                </svg>
              </button>
              <button
                onClick={handleNewChat}
                style={{
                  padding: "8px",
                  borderRadius: "8px",
                  backgroundColor: "transparent",
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgTertiary)}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={themeColors.textSecondary} strokeWidth="2">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
          )}

          <button
            style={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
              padding: "6px 12px",
              borderRadius: "8px",
              backgroundColor: "transparent",
              border: "none",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: 500,
              color: themeColors.textPrimary,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgTertiary)}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
          >
            Nano
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={themeColors.textMuted} strokeWidth="2">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px" }}>
            <ThemeToggle />
            <Link
              href="/profile/settings"
              style={{
                padding: "8px",
                borderRadius: "8px",
                display: "flex",
                alignItems: "center",
                textDecoration: "none",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgTertiary)}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={themeColors.textSecondary} strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </Link>
            <ProfileDropdown userEmail={user?.email || ""} userName={user?.displayName || ""} />
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: "auto" }}>
          {messages.length === 0 && !streamingContent ? (
            <div
              style={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "16px",
              }}
            >
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "50%",
                  backgroundColor: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "24px",
                }}
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="#000000">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
                </svg>
              </div>
              <h1 style={{ fontSize: "28px", fontWeight: 600, color: themeColors.textPrimary, marginBottom: "32px" }}>
                What can I help with?
              </h1>

              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "12px", maxWidth: "600px" }}>
                {["What is Python?", "Explain APIs", "What is Git?", "What is encryption?"].map((s, i) => (
                  <button
                    key={i}
                    onClick={() => setInput(s)}
                    style={{
                      padding: "10px 20px",
                      borderRadius: "24px",
                      border: `1px solid ${themeColors.border}`,
                      backgroundColor: "transparent",
                      color: themeColors.textPrimary,
                      fontSize: "14px",
                      cursor: "pointer",
                      transition: "background-color 0.2s",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgTertiary)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ maxWidth: "768px", margin: "0 auto", padding: "24px 16px" }}>
              {messages.map((msg, idx) => (
                <div key={idx} style={{ marginBottom: "24px" }}>
                  {msg.role === "user" ? (
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <div
                        style={{
                          maxWidth: "80%",
                          backgroundColor: themeColors.bgTertiaryTransparent,
                          backdropFilter: "blur(8px)",
                          borderRadius: "20px",
                          padding: "12px 16px",
                          color: themeColors.textPrimary,
                        }}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: "16px" }}>
                      <div
                        style={{
                          width: "32px",
                          height: "32px",
                          borderRadius: "50%",
                          backgroundColor: msg.error ? "#f87171" : themeColors.accent,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {msg.error ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                          </svg>
                        ) : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
                          </svg>
                        )}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            color: msg.error ? "#f87171" : themeColors.textPrimary,
                            lineHeight: 1.7,
                          }}
                        >
                          {msg.content}
                        </div>
                        {msg.error && (
                          <button
                            onClick={handleRetry}
                            style={{
                              marginTop: "12px",
                              padding: "8px 16px",
                              borderRadius: "8px",
                              backgroundColor: themeColors.bgTertiary,
                              border: `1px solid ${themeColors.border}`,
                              color: themeColors.textPrimary,
                              fontSize: "14px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgHover)}
                            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = themeColors.bgTertiary)}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="23 4 23 10 17 10" />
                              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                            </svg>
                            Retry
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* Streaming response */}
              {streamingContent && (
                <div style={{ display: "flex", gap: "16px", marginBottom: "24px" }}>
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      backgroundColor: themeColors.accent,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
                    </svg>
                  </div>
                  <div style={{ flex: 1, color: themeColors.textPrimary, lineHeight: 1.7 }}>
                    {streamingContent}
                    <span className="cursor-blink">▊</span>
                  </div>
                </div>
              )}

              {/* Loading indicator */}
              {isLoading && !streamingContent && (
                <div style={{ display: "flex", gap: "16px", marginBottom: "24px" }}>
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      backgroundColor: themeColors.accent,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
                    </svg>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", paddingTop: "8px" }}>
                    <div className="bounce-dot" style={{ animationDelay: "-0.3s" }} />
                    <div className="bounce-dot" style={{ animationDelay: "-0.15s" }} />
                    <div className="bounce-dot" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input */}
        <div style={{ padding: "16px" }}>
          <div style={{ maxWidth: "768px", margin: "0 auto" }}>
            <div
              style={{
                backgroundColor: themeColors.bgTertiaryTransparent,
                backdropFilter: "blur(10px)",
                borderRadius: "24px",
                border: `1px solid ${themeColors.border}`,
                display: "flex",
                alignItems: "flex-end",
              }}
            >
              <button
                style={{
                  padding: "12px",
                  backgroundColor: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: themeColors.textSecondary,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Message Nano"
                rows={1}
                style={{
                  flex: 1,
                  backgroundColor: "transparent",
                  border: "none",
                  padding: "12px 8px",
                  fontSize: "15px",
                  color: themeColors.textPrimary,
                  resize: "none",
                  outline: "none",
                  minHeight: "24px",
                  maxHeight: "200px",
                  fontFamily: "inherit",
                }}
              />
              <button
                onClick={() => handleSend()}
                disabled={!input.trim() || isLoading}
                style={{
                  padding: "8px",
                  margin: "8px",
                  borderRadius: "50%",
                  backgroundColor: !input.trim() || isLoading ? "#676767" : "#ffffff",
                  color: !input.trim() || isLoading ? "#424242" : "#000000",
                  border: "none",
                  cursor: !input.trim() || isLoading ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {isLoading ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="spin-icon">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" style={{ opacity: 0.25 }} />
                    <path
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      style={{ opacity: 0.75 }}
                    />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                )}
              </button>
            </div>
            <p style={{ textAlign: "center", fontSize: "12px", color: themeColors.textMuted, marginTop: "12px" }}>
              Nano can make mistakes. Check important info.
            </p>
          </div>
        </div>
      </main>

      <style jsx global>{`
        ::placeholder {
          color: ${themeColors.textMuted};
        }
        .bounce-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background-color: ${themeColors.textMuted};
          animation: bounce 1s infinite;
        }
        .cursor-blink {
          animation: blink 1s infinite;
          margin-left: 2px;
        }
        .spin-icon {
          animation: spin 1s linear infinite;
        }
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes blink {
          0%, 50% { opacity: 1; }
          51%, 100% { opacity: 0; }
        }
        ::-webkit-scrollbar {
          width: 8px;
        }
        ::-webkit-scrollbar-track {
          background: transparent;
        }
        ::-webkit-scrollbar-thumb {
          background: ${themeColors.textMuted};
          border-radius: 4px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: ${themeColors.textSecondary};
        }
      `}</style>
    </div>
  );
}
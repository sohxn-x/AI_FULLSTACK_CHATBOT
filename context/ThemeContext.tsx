"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark" | "system";

type ThemeContextType = {
  theme: Theme;
  actualTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [actualTheme, setActualTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    // Load saved theme
    const savedTheme = localStorage.getItem("nano-theme") as Theme;
    if (savedTheme) {
      setTheme(savedTheme);
    }

    // Set initial actual theme
    updateActualTheme(savedTheme || "dark");
  }, []);

  useEffect(() => {
    updateActualTheme(theme);
    localStorage.setItem("nano-theme", theme);
  }, [theme]);

  const updateActualTheme = (currentTheme: Theme) => {
    let resolvedTheme: "light" | "dark";

    if (currentTheme === "system") {
      resolvedTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } else {
      resolvedTheme = currentTheme;
    }

    setActualTheme(resolvedTheme);
    
    // Update CSS custom properties
    const root = document.documentElement;
    if (resolvedTheme === "dark") {
      root.style.setProperty("--bg-primary", "#212121");
      root.style.setProperty("--bg-primary-transparent", "#212121E6"); // 90% opacity
      root.style.setProperty("--bg-secondary", "#171717");
      root.style.setProperty("--bg-secondary-transparent", "#171717CC"); // 80% opacity
      root.style.setProperty("--bg-tertiary", "#2f2f2f");
      root.style.setProperty("--bg-tertiary-transparent", "#2f2f2fCC"); // 80% opacity
      root.style.setProperty("--bg-hover", "#3a3a3a");
      root.style.setProperty("--border", "#3f3f3f");
      root.style.setProperty("--text-primary", "#ececec");
      root.style.setProperty("--text-secondary", "#b4b4b4");
      root.style.setProperty("--text-muted", "#8e8e8e");
      root.style.setProperty("--accent", "#19c37d");
    } else {
      root.style.setProperty("--bg-primary", "#fafafa");
      root.style.setProperty("--bg-primary-transparent", "#fafafaE6"); // 90% opacity
      root.style.setProperty("--bg-secondary", "#f1f3f4");
      root.style.setProperty("--bg-secondary-transparent", "#f1f3f4CC"); // 80% opacity
      root.style.setProperty("--bg-tertiary", "#e8eaed");
      root.style.setProperty("--bg-tertiary-transparent", "#e8eaedCC"); // 80% opacity
      root.style.setProperty("--bg-hover", "#dadce0");
      root.style.setProperty("--border", "#c4c7c5");
      root.style.setProperty("--text-primary", "#1f1f1f");
      root.style.setProperty("--text-secondary", "#5f6368");
      root.style.setProperty("--text-muted", "#80868b");
      root.style.setProperty("--accent", "#1a73e8");
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, actualTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}

// CSS variables-based colors
export const themeColors = {
  bgPrimary: "var(--bg-primary)",
  bgPrimaryTransparent: "var(--bg-primary-transparent)",
  bgSecondary: "var(--bg-secondary)",
  bgSecondaryTransparent: "var(--bg-secondary-transparent)",
  bgTertiary: "var(--bg-tertiary)",
  bgTertiaryTransparent: "var(--bg-tertiary-transparent)",
  bgHover: "var(--bg-hover)",
  border: "var(--border)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  accent: "var(--accent)",
  error: "#f87171",
};
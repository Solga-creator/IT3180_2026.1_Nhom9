import { useEffect, useState } from "react";
import { Icon } from "./Icons.jsx";

const STORAGE_KEY = "bluemoon-theme";

function readTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function applyTheme(theme) {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* Private mode can block storage; the choice still applies this visit. */
  }
  window.dispatchEvent(new Event("bluemoon-theme"));
}

export function ThemeToggle({ className = "ghost icon-only" }) {
  const [theme, setTheme] = useState(readTheme);
  const dark = theme === "dark";

  useEffect(() => {
    const sync = () => setTheme(readTheme());
    window.addEventListener("bluemoon-theme", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("bluemoon-theme", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <button
      type="button"
      className={className}
      aria-pressed={dark}
      aria-label={dark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
      title={dark ? "Giao diện sáng" : "Giao diện tối"}
      onClick={() => {
        const next = dark ? "light" : "dark";
        applyTheme(next);
        setTheme(next);
      }}
    >
      <Icon name={dark ? "sun" : "moon"} size={17} />
    </button>
  );
}

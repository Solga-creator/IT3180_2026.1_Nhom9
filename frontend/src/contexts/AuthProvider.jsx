import { useEffect, useMemo, useState } from "react";
import { api, getToken, onUnauthorized, setToken } from "../services/api.js";
import { AuthContext } from "./authContext.js";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState("");
  const [bootAttempt, setBootAttempt] = useState(0);

  useEffect(() => {
    return onUnauthorized(() => {
      setToken(null);
      setUser(null);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      if (!getToken()) {
        setBootError("");
        setReady(true);
        return;
      }
      try {
        const data = await api("/api/auth/me", {
          suppressUnauthorizedHandler: true,
        });
        if (!cancelled) {
          setBootError("");
          setUser(data.user);
        }
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          setToken(null);
          if (!cancelled) {
            setBootError("");
            setUser(null);
          }
        } else if (!cancelled) {
          setBootError(
            err?.message ||
              "Không thể xác minh phiên đăng nhập do lỗi mạng hoặc máy chủ.",
          );
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    }
    boot();
    return () => {
      cancelled = true;
    };
  }, [bootAttempt]);

  const value = useMemo(
    () => ({
      user,
      ready,
      bootError,
      retryBoot() {
        setReady(false);
        setBootError("");
        setBootAttempt((n) => n + 1);
      },
      async login(username, password) {
        const data = await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({
            username,
            password,
          }),
        });
        setToken(data.token);
        setBootError("");
        setUser(data.user);
        return data.user;
      },
      updateUser(nextUser) {
        setUser(nextUser);
      },
      logout() {
        setToken(null);
        setBootError("");
        setUser(null);
      },
    }),
    [user, ready, bootError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet } from "react-router-dom";

import apiClient, { ApiError } from "../../services/apiClient";
import AuthContext from "./auth-context";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    let isMounted = true;

    apiClient("auth/me")
      .then((result) => {
        if (isMounted) {
          setUser(result.user);
        }
      })
      .catch((error) => {
        if (isMounted) {
          if (error instanceof ApiError && error.status === 401) {
            setUser(null);
          } else {
            setAuthError(error.message || "Tidak dapat memeriksa sesi admin.");
          }
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    setIsLoading(true);
    setAuthError("");

    try {
      const result = await apiClient("auth/login", {
        method: "POST",
        body: credentials,
      });
      setUser(result.user);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await apiClient("auth/logout", { method: "POST" });
    setUser(null);
    setAuthError("");
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, authError, login, logout }),
    [user, isLoading, authError, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AdminAuthProvider() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}


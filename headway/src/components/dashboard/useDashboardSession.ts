"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, dashboardPath, type AuthUser, type UserRole } from "@/lib/api";

export function useDashboardSession(role: UserRole) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [errorCode, setErrorCode] = useState("");

  const loadUser = useCallback(async () => {
    const result = await api<{ user: AuthUser }>("/auth/me");
    if (result.user.role !== role) {
      router.replace(dashboardPath(result.user.role));
      return null;
    }
    setUser(result.user);
    return result.user;
  }, [role, router]);

  useEffect(() => {
    let active = true;

    loadUser().catch((error) => {
      if (!active) return;
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/login");
        return;
      }
      if (error instanceof ApiError && error.code === "EMAIL_NOT_VERIFIED") {
        router.replace("/verify-email");
        return;
      }

      setErrorCode(error instanceof ApiError ? error.code : "REQUEST_FAILED");
    });

    return () => {
      active = false;
    };
  }, [loadUser, router]);

  async function logout() {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  async function refresh() {
    try {
      await loadUser();
    } catch {
      setErrorCode("REQUEST_FAILED");
    }
  }

  return { user, errorCode, logout, refresh };
}

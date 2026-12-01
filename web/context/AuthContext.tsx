
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import axios from "axios";

import api from "@/lib/api";
import type { User } from "@/types/dashboard";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

interface UserResponse {
  success: boolean;
  message?: string;
  data: User;
}

const AuthContext = createContext<
  AuthContextType | undefined
>(undefined);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Retrieve authenticated user from the backend
  const fetchUser = useCallback(
    async (signal?: AbortSignal): Promise<User> => {
      const response = await api.get<UserResponse>(
        "/auth/me",
        { signal }
      );

      if (
        !response.data.success ||
        !response.data.data
      ) {
        throw new Error("Invalid user session");
      }

      return response.data.data;
    },
    []
  );

  // Refresh authenticated user information
  const refreshUser = useCallback(async () => {
    try {
      const currentUser = await fetchUser();

      setUser(currentUser);
    } catch (error) {
      if (
        axios.isAxiosError(error) &&
        [401, 403].includes(
          error.response?.status ?? 0
        )
      ) {
        setUser(null);
        router.replace("/login");
      }

      throw error;
    }
  }, [fetchUser, router]);

  // Check authentication when the application loads
  useEffect(() => {
    const controller = new AbortController();

    // Remove tokens left by the previous implementation
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("refreshToken");
    sessionStorage.removeItem("user");

    const checkAuth = async () => {
      try {
        const currentUser = await fetchUser(
          controller.signal
        );

        if (!controller.signal.aborted) {
          setUser(currentUser);
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        setUser(null);

        if (
          axios.isAxiosError(error) &&
          [401, 403].includes(
            error.response?.status ?? 0
          )
        ) {
          router.replace("/login");
        } else {
          toast.error(
            "Unable to verify your session. Please try again."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void checkAuth();

    return () => {
      controller.abort();
    };
  }, [fetchUser, router]);

  // Logout and clear authentication cookies
  // through the backend
  const logout = useCallback(async () => {
    try {
      const response = await api.post(
        "/auth/logout"
      );

      if (!response.data.success) {
        throw new Error("Logout failed");
      }

      setUser(null);

      toast.success("Logged out successfully");

      router.replace("/login");
      router.refresh();
    } catch {
      toast.error(
        "Unable to logout. Please try again."
      );
    }
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used within AuthProvider"
    );
  }

  return context;
}

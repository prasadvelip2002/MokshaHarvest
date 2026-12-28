import axios from "axios";
import type { ApiResponse } from "@/types";
import { getOrCreateGuestToken } from "@/lib/utils";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5050";

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  withCredentials: true,
  timeout: 60000,
  headers: {
    "Content-Type": "application/json",
  },
});

const inFlightGetRequests = new Map<string, Promise<unknown>>();

/**
 * Coalesces identical concurrent GET requests in the browser (e.g. StrictMode double
 * mounts, rapid double-clicks, or multiple components requesting the same catalogue data)
 * so only one network request hits the backend.
 */
export function dedupeGet<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const existing = inFlightGetRequests.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = factory().finally(() => {
    inFlightGetRequests.delete(key);
  });
  inFlightGetRequests.set(key, promise);
  return promise;
}

let accessTokenMemory: string | null = null;

export function setAccessToken(token: string | null) {
  accessTokenMemory = token;
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

apiClient.interceptors.request.use((config) => {
  if (accessTokenMemory) {
    config.headers.Authorization = `Bearer ${accessTokenMemory}`;
  }
  if (typeof window !== "undefined") {
    config.headers["X-Guest-Token"] = getOrCreateGuestToken();
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url?.includes("/auth/")) {
      originalRequest._retry = true;
      try {
        const refreshRes = await axios.post<ApiResponse<{ accessToken: string }>>(
          `${API_BASE_URL}/api/v1/auth/refresh`,
          {},
          { withCredentials: true }
        );
        if (refreshRes.data?.data?.accessToken) {
          setAccessToken(refreshRes.data.data.accessToken);
          originalRequest.headers.Authorization = `Bearer ${refreshRes.data.data.accessToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        setAccessToken(null);
      }
    }
    const isTimeout = error.code === "ECONNABORTED" || /timeout/i.test(error.message || "");
    const message = isTimeout
      ? "Server is waking up or your connection is slow. Please try again in a moment."
      : error.response?.data?.errors?.[0] ||
        error.response?.data?.message ||
        error.message ||
        "Request failed";
    return Promise.reject(new ApiError(message, error.response?.status));
  }
);

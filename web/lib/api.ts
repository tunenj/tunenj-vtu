
import axios from "axios";

// Backend API response error structure
interface ApiErrorResponse {
  success?: boolean;
  message?: string;
  errors?: Record<string, string | string[]>;
  code?: string;
}

// Create Axios instance
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,

  headers: {
    "Content-Type": "application/json",
  },

  // Automatically send authentication cookies
  withCredentials: true,

  timeout: 30000,
});

// Extract readable API error messages
export const getApiError = (
  error: unknown
): string => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const response = error.response;
    const data = response?.data;

    // Request cancelled
    if (error.code === "ERR_CANCELED") {
      return "Request cancelled.";
    }

    // Request timeout
    if (
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT"
    ) {
      return "Request timed out. Please try again.";
    }

    // Network or connection error
    if (!response) {
      return "Unable to connect to the server. Please check your internet connection.";
    }

    // Backend error message
    if (
      typeof data?.message === "string" &&
      data.message.trim()
    ) {
      return data.message;
    }

    // Backend field validation errors
    if (data?.errors) {
      for (const value of Object.values(data.errors)) {
        if (typeof value === "string" && value.trim()) {
          return value;
        }

        if (Array.isArray(value)) {
          const message = value.find(
            (item) =>
              typeof item === "string" && item.trim()
          );

          if (message) return message;
        }
      }
    }

    // HTTP status error messages
    switch (response.status) {
      case 400:
        return "Invalid request. Please check your details.";

      case 401:
        return "Your session has expired or your credentials are invalid.";

      case 403:
        return "You do not have permission to perform this action.";

      case 404:
        return "The requested resource was not found.";

      case 405:
        return "Request method is not allowed.";

      case 409:
        return "This record already exists or conflicts with an existing request.";

      case 422:
        return "Please check the information you provided.";

      case 429:
        return "Too many requests. Please try again later.";

      case 500:
        return "Something went wrong on the server.";

      case 502:
        return "Unable to reach the server.";

      case 503:
        return "Service temporarily unavailable.";

      case 504:
        return "The server took too long to respond.";

      default:
        return "Something went wrong. Please try again.";
    }
  }

  // Handle standard JavaScript errors
  if (error instanceof Error) {
    return error.message || "An unexpected error occurred.";
  }

  return "Something went wrong. Please try again.";
};

// Response interceptor for development debugging
api.interceptors.response.use(
  (response) => response,

  (error: unknown) => {
    if (
      process.env.NODE_ENV === "development" &&
      axios.isAxiosError<ApiErrorResponse>(error) &&
      error.code !== "ERR_CANCELED"
    ) {
      console.error("API Error:", {
        method: error.config?.method?.toUpperCase(),
        endpoint: error.config?.url?.split("?")[0],
        status: error.response?.status,
        code: error.code,
        errorFields: Object.keys(
          error.response?.data?.errors || {}
        ),
      });
    }

    return Promise.reject(error);
  }
);

export default api;

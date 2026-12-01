
"use client";

import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";

import {
  Loader2,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

import AuthInput from "@/components/auth/AuthInput";
import PasswordInput from "@/components/auth/PasswordInput";
import api, { getApiError } from "@/lib/api";

const initialFormData = {
  identifier: "",
  password: "",
};

type FormData = typeof initialFormData;

type FormErrors = Partial<
  Record<keyof FormData, string>
>;

interface LoginResponse {
  success: boolean;
  message?: string;
  errors?: FormErrors & {
    email?: string;
    phone?: string;
    phoneNumber?: string;
  };
}

interface UserResponse {
  success: boolean;
  message?: string;
  data?: {
    id?: string;
    firstName: string;
    lastName: string;
    email: string;
  };
}

export default function LoginPage() {
  const router = useRouter();

  const [formData, setFormData] =
    useState<FormData>(initialFormData);

  const [errors, setErrors] =
    useState<FormErrors>({});

  const [loading, setLoading] = useState(false);

  // Handle input changes
  const handleChange = (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear field-specific errors
    setErrors((prev) => ({
      ...prev,
      [name]: "",
    }));
  };

  // Validate login form
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    const identifier = formData.identifier.trim();

    // Validate email or phone number
    if (!identifier) {
      newErrors.identifier =
        "Email or phone number is required";
    } else {
      const isEmail =
        /^\S+@\S+\.\S+$/.test(identifier);

      const isPhone =
        /^(?:\+234|234|0)[789][01]\d{8}$/.test(
          identifier.replace(/[\s-]/g, "")
        );

      if (!isEmail && !isPhone) {
        newErrors.identifier =
          "Enter a valid email or phone number";
      }
    }

    // Validate password
    if (!formData.password) {
      newErrors.password = "Password is required";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      const firstError =
        Object.values(newErrors)[0];

      toast.error(
        firstError ||
          "Please check your login details."
      );

      if (process.env.NODE_ENV === "development") {
        console.warn(
          "Login blocked by frontend validation:",
          Object.keys(newErrors)
        );
      }

      return false;
    }

    return true;
  };

  // Handle backend error responses
  const handleBackendError = (
    data?: LoginResponse,
    fallbackMessage = "Login failed. Please try again."
  ) => {
    const fieldErrors = data?.errors || {};

    const normalizedErrors: FormErrors = {
      identifier:
        fieldErrors.identifier ||
        fieldErrors.email ||
        fieldErrors.phone ||
        fieldErrors.phoneNumber ||
        "",

      password: fieldErrors.password || "",
    };

    setErrors(normalizedErrors);

    const message =
      data?.message ||
      Object.values(normalizedErrors).find(Boolean) ||
      fallbackMessage;

    toast.error(message);
  };

  // Submit login form
  const handleSubmit = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (loading) return;

    setErrors({});

    if (!validateForm()) return;

    setLoading(true);

    try {
      const identifier =
        formData.identifier.trim();

      const payload = {
        identifier: identifier.includes("@")
          ? identifier.toLowerCase()
          : identifier.replace(/[\s-]/g, ""),

        password: formData.password,
      };

      // Development request logging
      // Never log passwords or authentication tokens
      if (process.env.NODE_ENV === "development") {
        console.info("Sending login request:", {
          method: "POST",
          url: api.getUri({
            url: "/auth/login",
          }),
        });
      }

      // Backend authenticates the customer
      // and sets HttpOnly authentication cookies
      const response = await api.post<LoginResponse>(
        "/auth/login",
        payload,
        {
          withCredentials: true,
        }
      );

      const responseData = response.data;

      // Safe development response logging
      if (process.env.NODE_ENV === "development") {
        console.info("Login response:", {
          status: response.status,
          success: responseData.success,
          message: responseData.message,
          errorFields: Object.keys(
            responseData.errors || {}
          ),
        });
      }

      // Handle unsuccessful login
      if (!responseData.success) {
        handleBackendError(responseData);
        return;
      }

      // Remove legacy authentication data
      // from the previous implementation
      try {
        sessionStorage.removeItem("accessToken");
        sessionStorage.removeItem("refreshToken");
        sessionStorage.removeItem("user");
      } catch {
        // Storage may be unavailable
      }

      // Confirm that the browser received the
      // authentication cookies successfully
      try {
        const sessionResponse =
          await api.get<UserResponse>(
            "/auth/me",
            {
              withCredentials: true,
            }
          );

        if (
          !sessionResponse.data.success ||
          !sessionResponse.data.data
        ) {
          toast.error(
            "Unable to establish your session. Please try again."
          );

          return;
        }
      } catch {
        toast.error(
          "Unable to verify your session. Please try again."
        );

        return;
      }

      // Clear sensitive form data
      setFormData(initialFormData);

      // Display success notification
      toast.success(
        responseData.message || "Login successful!",
        {
          description: "Welcome back to Tunenj.",
        }
      );

      // Redirect authenticated customer
      router.replace("/dashboard");
      router.refresh();

    } catch (error: unknown) {
      // Handle Axios API errors
      if (axios.isAxiosError<LoginResponse>(error)) {
        const data = error.response?.data;

        if (
          process.env.NODE_ENV === "development"
        ) {
          console.error("Login API error:", {
            status: error.response?.status,
            code: error.code,
            message: data?.message || error.message,
            errorFields: Object.keys(
              data?.errors || {}
            ),
          });
        }

        handleBackendError(
          data,
          getApiError(error)
        );

      } else {
        if (
          process.env.NODE_ENV === "development"
        ) {
          console.error("Unexpected login error");
        }

        toast.error(getApiError(error));
      }

    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Heading */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          Welcome back
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-gray-500">
          Login to your Tunenj account to continue.
        </p>
      </div>

      {/* Login Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6"
        noValidate
      >
        {/* Email or Phone Number */}
        <AuthInput
          label="Email or phone number"
          name="identifier"
          type="text"
          placeholder="Enter email or phone number"
          value={formData.identifier}
          onChange={handleChange}
          error={errors.identifier}
          autoComplete="username"
          disabled={loading}
          required
        />

        {/* Password */}
        <PasswordInput
          label="Password"
          name="password"
          placeholder="Enter your password"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
          autoComplete="current-password"
          disabled={loading}
          required
        />

        {/* Forgot Password */}
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-emerald-700 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        {/* Login Button */}
        <button
          type="submit"
          disabled={loading}
          aria-busy={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2
                size={20}
                className="animate-spin"
              />

              Logging in...
            </>
          ) : (
            <>
              Login

              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>

      {/* Registration Link */}
      <p className="mt-8 text-center text-sm text-gray-600">
        Don&apos;t have an account?{" "}

        <Link
          href="/register"
          className="font-semibold text-emerald-700 hover:underline"
        >
          Create an account
        </Link>
      </p>

      {/* Security Information */}
      <div className="mt-10 flex items-center gap-4 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
        <div className="shrink-0 rounded-full bg-emerald-100 p-3">
          <ShieldCheck
            size={24}
            className="text-emerald-700"
          />
        </div>

        <div>
          <h3 className="text-sm font-semibold text-emerald-800">
            Keep your account safe
          </h3>

          <p className="mt-1 text-xs leading-relaxed text-emerald-700">
            Never share your password, transaction PIN
            or verification code with anyone.
          </p>
        </div>
      </div>
    </div>
  );
}

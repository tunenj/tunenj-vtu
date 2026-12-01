"use client";

import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { Loader2, ArrowRight } from "lucide-react";

import AuthInput from "@/components/auth/AuthInput";
import PasswordInput from "@/components/auth/PasswordInput";
import api, { getApiError } from "@/lib/api";

const initialFormData = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  referralCode: "",
};

type FormData = typeof initialFormData;

type FormErrors = Partial<Record<keyof FormData, string>>;

interface RegisterResponse {
  success: boolean;
  message?: string;
  errors?: FormErrors & {
    phoneNumber?: string;
  };
  email?: string;
  expiresIn?: number;
  resendIn?: number;
  codeLength?: number;
}

export default function RegisterPage() {
  const router = useRouter();

  const [formData, setFormData] =
    useState<FormData>(initialFormData);

  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Handle input changes
  const handleChange = (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const { name, value } = e.target;

    const updatedValue =
      name === "phone"
        ? value.replace(/\D/g, "").slice(0, 11)
        : value;

    setFormData((prev) => ({
      ...prev,
      [name]: updatedValue,
    }));

    // Clear field-specific errors when typing
    setErrors((prev) => ({
      ...prev,
      [name]: "",
      ...(name === "password" && {
        confirmPassword: "",
      }),
    }));
  };

  // Validate registration form
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // First name validation
    if (formData.firstName.trim().length < 2) {
      newErrors.firstName = "Enter a valid first name";
    }

    // Last name validation
    if (formData.lastName.trim().length < 2) {
      newErrors.lastName = "Enter a valid last name";
    }

    // Email validation
    if (!/^\S+@\S+\.\S+$/.test(formData.email.trim())) {
      newErrors.email = "Enter a valid email address";
    }

    // Nigerian phone number validation
    if (!/^0[789][01]\d{8}$/.test(formData.phone)) {
      newErrors.phone =
        "Enter a valid Nigerian phone number";
    }

    // Password validation
    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

    if (!passwordRegex.test(formData.password)) {
      newErrors.password =
        "Use at least 8 characters, uppercase, lowercase, number and symbol";
    } else if (
      new TextEncoder().encode(formData.password).length > 72
    ) {
      newErrors.password = "Password is too long";
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      newErrors.confirmPassword =
        "Please confirm your password";
    } else if (
      formData.password !== formData.confirmPassword
    ) {
      newErrors.confirmPassword =
        "Passwords do not match";
    }

    setErrors(newErrors);

    // Display validation error toast
    if (Object.keys(newErrors).length > 0) {
      const firstError = Object.values(newErrors)[0];

      toast.error(
        firstError || "Please check your registration details."
      );

      if (process.env.NODE_ENV === "development") {
        console.warn(
          "Registration blocked by frontend validation:",
          Object.keys(newErrors)
        );
      }

      return false;
    }

    return true;
  };

  // Handle backend error responses
  const handleBackendError = (
    data?: RegisterResponse,
    fallbackMessage = "Registration failed. Please try again."
  ) => {
    const { phoneNumber, ...fieldErrors } =
      data?.errors || {};

    // Map backend phoneNumber error to phone input
    const normalizedErrors: FormErrors = {
      ...fieldErrors,
      ...(phoneNumber && {
        phone: phoneNumber,
      }),
    };

    // Display errors below affected input fields
    setErrors(normalizedErrors);

    const message =
      data?.message ||
      Object.values(normalizedErrors)[0] ||
      fallbackMessage;

    // Display backend error using toast only
    toast.error(message);
  };

  // Submit registration form
  const handleSubmit = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (loading) return;

    // Clear previous field errors
    setErrors({});

    // Validate registration form
    if (!validateForm()) return;

    // Validate terms and conditions
    if (!acceptedTerms) {
      toast.error(
        "Please accept the terms and conditions."
      );

      if (process.env.NODE_ENV === "development") {
        console.warn(
          "Registration blocked: terms not accepted."
        );
      }

      return;
    }

    setLoading(true);

    try {
      const payload = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone,
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        acceptedTerms,

        ...(formData.referralCode.trim() && {
          referralCode: formData.referralCode.trim(),
        }),
      };

      // Log request during development
      if (process.env.NODE_ENV === "development") {
        console.info("Sending registration request:", {
          method: "POST",
          url: api.getUri({
            url: "/auth/register",
          }),
        });
      }

      // Send registration request
      const response = await api.post<RegisterResponse>(
        "/auth/register",
        payload
      );

      const data = response.data;

      // Log backend response during development
      if (process.env.NODE_ENV === "development") {
        console.info("Registration response:", {
          status: response.status,
          success: data.success,
          message: data.message,
          errorFields: Object.keys(data.errors || {}),
        });
      }

      // Handle successful registration
      if (data.success) {
        sessionStorage.setItem(
          "registrationEmail",
          data.email || payload.email
        );

        // Store OTP expiry duration
        sessionStorage.setItem(
          "otpExpiresIn",
          String(data.expiresIn ?? 600)
        );

        // Store OTP resend duration
        sessionStorage.setItem(
          "otpResendIn",
          String(data.resendIn ?? 60)
        );

        // Store OTP code length
        sessionStorage.setItem(
          "otpCodeLength",
          String(data.codeLength ?? 4)
        );

        // Display success toast
        toast.success(
          data.message || "Registration successful!",
          {
            description:
              "Please check your email for your verification code.",
          }
        );

        // Redirect to OTP verification page
        router.push("/verify-otp");

        return;
      }

      // Handle HTTP 2xx responses with success: false
      handleBackendError(data);

    } catch (error: unknown) {

      // Handle Axios API errors
      if (axios.isAxiosError<RegisterResponse>(error)) {
        const data = error.response?.data;

        if (process.env.NODE_ENV === "development") {
          console.error("Registration API error:", {
            status: error.response?.status,
            code: error.code,
            message: data?.message || error.message,
            errorFields: Object.keys(data?.errors || {}),
          });
        }

        // Display backend error toast and field errors
        handleBackendError(
          data,
          getApiError(error)
        );

      } else {
        // Handle unexpected errors
        const message = getApiError(error);

        if (process.env.NODE_ENV === "development") {
          console.error("Unexpected registration error");
        }

        toast.error(message);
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
          Create an account
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-gray-500">
          Join Tunenj and start enjoying convenient
          digital payments.
        </p>
      </div>

      {/* Registration Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5"
        noValidate
      >
        {/* First Name and Last Name */}
        <div className="grid gap-4 sm:grid-cols-2">
          <AuthInput
            label="First name"
            name="firstName"
            placeholder="First name"
            value={formData.firstName}
            onChange={handleChange}
            error={errors.firstName}
            autoComplete="given-name"
            maxLength={50}
            disabled={loading}
            required
          />

          <AuthInput
            label="Last name"
            name="lastName"
            placeholder="Last name"
            value={formData.lastName}
            onChange={handleChange}
            error={errors.lastName}
            autoComplete="family-name"
            maxLength={50}
            disabled={loading}
            required
          />
        </div>

        {/* Email Address */}
        <AuthInput
          label="Email address"
          name="email"
          type="email"
          placeholder="you@example.com"
          value={formData.email}
          onChange={handleChange}
          error={errors.email}
          autoComplete="email"
          disabled={loading}
          required
        />

        {/* Phone Number */}
        <AuthInput
          label="Phone number"
          name="phone"
          type="tel"
          inputMode="numeric"
          placeholder="08012345678"
          value={formData.phone}
          onChange={handleChange}
          error={errors.phone}
          autoComplete="tel-national"
          maxLength={11}
          disabled={loading}
          required
        />

        {/* Password */}
        <PasswordInput
          label="Password"
          name="password"
          placeholder="Create a strong password"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
          autoComplete="new-password"
          disabled={loading}
          required
        />

        {/* Confirm Password */}
        <PasswordInput
          label="Confirm password"
          name="confirmPassword"
          placeholder="Confirm your password"
          value={formData.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          autoComplete="new-password"
          disabled={loading}
          required
        />

        {/* Referral Code */}
        <AuthInput
          label="Referral code (optional)"
          name="referralCode"
          placeholder="Enter referral code"
          value={formData.referralCode}
          onChange={handleChange}
          error={errors.referralCode}
          disabled={loading}
        />

        {/* Terms and Conditions */}
        <div className="flex items-start gap-3">
          <input
            id="acceptedTerms"
            type="checkbox"
            checked={acceptedTerms}
            disabled={loading}
            onChange={(e) =>
              setAcceptedTerms(e.target.checked)
            }
            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-emerald-700"
          />

          <label
            htmlFor="acceptedTerms"
            className="text-sm leading-relaxed text-gray-600"
          >
            I agree to the{" "}
            <Link
              href="/terms-of-service"
              className="font-medium text-emerald-700 hover:underline"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy-policy"
              className="font-medium text-emerald-700 hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </label>
        </div>

        {/* Submit Button */}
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

              Creating account...
            </>
          ) : (
            <>
              Create Account
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>

      {/* Login Link */}
      <p className="mt-8 text-center text-sm text-gray-600">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-emerald-700 hover:underline"
        >
          Login
        </Link>
      </p>
    </div>
  );
}
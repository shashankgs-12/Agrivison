"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Phone,
  Globe,
  CheckCircle,
  AlertCircle,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneNumberInput } from "@/components/ui/phone-number-input";
import { getSession, signIn, useSession } from "next-auth/react";
import { useAuthStore } from "@/stores/auth-store";
import { startGoogleSignIn, useGoogleProviderStatus } from "@/hooks/use-google-auth";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut as firebaseSignOut,
} from "firebase/auth";
import type { ConfirmationResult } from "firebase/auth";
import { auth as firebaseAuth, isFirebasePhoneAuthConfigured } from "@/lib/firebase/config";

export default function LoginPage() {
  const { data: currentSession, status: sessionStatus } = useSession();
  const setUser = useAuthStore((state) => state.setUser);

  const [loginMethod, setLoginMethod] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [phoneCodeSent, setPhoneCodeSent] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [smsConsent, setSmsConsent] = useState(false);
  const googleProviderStatus = useGoogleProviderStatus();
  const [showPassword, setShowPassword] = useState(false);

  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [isPhoneLoading, setIsPhoneLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationResultRef = useRef<ConfirmationResult | null>(null);

  useEffect(()=>{
    const code=new URLSearchParams(window.location.search).get("error");
    if(!code)return;
    const frame=window.requestAnimationFrame(()=>setErrorMsg(code==="OAuthAccountNotLinked"
      ?"An account already uses this email. Sign in with your existing method."
      :"Sign-in could not be completed. Retry or use your email and password. If it continues, contact support."));
    return ()=>window.cancelAnimationFrame(frame);
  },[]);

  useEffect(() => {
    if (sessionStatus !== "authenticated" || !currentSession?.user?.id) return;

    window.location.replace(
      currentSession.user.requiresProfileCompletion
        ? "/complete-profile"
        : "/dashboard"
    );
  }, [currentSession, sessionStatus]);

  useEffect(() => {
    return () => {
      recaptchaVerifierRef.current?.clear();
      recaptchaVerifierRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!phoneCodeSent || resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phoneCodeSent, resendSeconds]);

  const syncUserFromSession = async (): Promise<{
    requiresProfileCompletion: boolean;
  } | null> => {
    const session = await getSession();
    const authenticatedUser = session?.user;

    if (!authenticatedUser?.id) {
      return null;
    }

    setUser({
      uid: authenticatedUser.id,
      name: authenticatedUser.name || "Farmer",
      email: authenticatedUser.email || "",
      phone: authenticatedUser.phone || "",
      role: authenticatedUser.role === "ADMIN" ? "admin" : "farmer",
      avatar: authenticatedUser.image || undefined,
      location: authenticatedUser.location || "GPS Location Active",
      subscription: authenticatedUser.subscription || "FREE",
    });

    return {
      requiresProfileCompletion: authenticatedUser.requiresProfileCompletion,
    };
  };

  const handleSendPhoneCode = async () => {
    setErrorMsg(null);

    if (!isFirebasePhoneAuthConfigured) {
      setErrorMsg(
        "Phone OTP is not configured yet. Add this app's Firebase web settings and enable Phone sign-in in Firebase Authentication."
      );
      return;
    }

    const normalizedPhone = phoneNumber.replace(/[\s()-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setErrorMsg("Enter your mobile number with its country code, such as +91 9876543210.");
      return;
    }
    if (!smsConsent) {
      setErrorMsg("Please agree to receive one SMS verification code before continuing.");
      return;
    }
    if (!recaptchaContainerRef.current) {
      setErrorMsg("The verification widget could not be loaded. Refresh the page and try again.");
      return;
    }

    setIsPhoneLoading(true);
    try {
      // reCAPTCHA tokens are single-use/short-lived. Resend with a fresh
      // verifier so an expired challenge cannot silently block a later SMS.
      recaptchaVerifierRef.current?.clear();
      recaptchaVerifierRef.current = null;
      const verifier =
        new RecaptchaVerifier(firebaseAuth, recaptchaContainerRef.current, {
          size: "normal",
        });
      recaptchaVerifierRef.current = verifier;

      confirmationResultRef.current = await signInWithPhoneNumber(
        firebaseAuth,
        normalizedPhone,
        verifier
      );
      setPhoneNumber(normalizedPhone);
      setPhoneCodeSent(true);
      setResendSeconds(60);
      setVerificationCode("");
      setErrorMsg(null);
    } catch (cause) {
      recaptchaVerifierRef.current?.clear();
      recaptchaVerifierRef.current = null;
      const code =
        cause && typeof cause === "object" && "code" in cause
          ? String(cause.code)
          : "";
      const errorName =
        cause && typeof cause === "object" && "name" in cause
          ? String(cause.name)
          : "UnknownError";
      console.warn("Firebase phone sign-in request failed", {
        code: /^auth\/[a-z0-9-]+$/.test(code) ? code : undefined,
        name: errorName,
      });
      if (code === "auth/unauthorized-domain") {
        setErrorMsg(`Firebase does not allow phone sign-in from ${window.location.hostname}. Add this hostname under Authentication → Settings → Authorized domains.`);
      } else if (code === "auth/operation-not-allowed") {
        setErrorMsg("Phone sign-in is disabled for this Firebase project. Enable the Phone provider in Firebase Authentication.");
      } else if (code === "auth/billing-not-enabled") {
        setErrorMsg("Firebase requires billing to send SMS from this project. Enable billing in Firebase Console, then try again.");
      } else if (code === "auth/too-many-requests" || code === "auth/quota-exceeded") {
        setErrorMsg("Firebase temporarily limited SMS requests. Wait a while or use a Firebase test phone number.");
      } else if (code === "auth/network-request-failed") {
        setErrorMsg("Network connection failed while requesting the code. Check your connection and try again.");
      } else if (code === "auth/invalid-phone-number") {
        setErrorMsg("Firebase rejected this number. Check the country code and mobile number, then try again.");
      } else if (code === "auth/invalid-app-credential" || code === "auth/captcha-check-failed") {
        setErrorMsg("Firebase could not verify reCAPTCHA. Check that localhost is authorized in Firebase, allow reCAPTCHA in your browser, and try again.");
      } else if (code === "auth/invalid-api-key" || code === "auth/app-not-authorized") {
        setErrorMsg("Firebase rejected this app configuration. Check the web app settings and authorized domains in Firebase Console.");
      } else {
        const safeCode = /^auth\/[a-z0-9-]+$/.test(code) ? ` (${code})` : "";
        const safeName = !safeCode && /^[A-Za-z][A-Za-z0-9]*Error$/.test(errorName)
          ? ` (${errorName})`
          : "";
        setErrorMsg(`Could not send the verification code${safeCode || safeName}. Check the phone number, reCAPTCHA, and Firebase SMS settings, then try again.`);
      }
    } finally {
      setIsPhoneLoading(false);
    }
  };

  const handleVerifyPhoneCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!confirmationResultRef.current) {
      setErrorMsg("Request a verification code first.");
      return;
    }
    if (!/^\d{6}$/.test(verificationCode.trim())) {
      setErrorMsg("Enter the 6-digit code sent to your mobile number.");
      return;
    }

    setIsPhoneLoading(true);
    try {
      const firebaseUser = (await confirmationResultRef.current.confirm(verificationCode.trim())).user;
      const idToken = await firebaseUser.getIdToken(true);
      const result = await signIn("firebase-phone", {
        idToken,
        redirect: false,
      });
      const syncedSession = await syncUserFromSession();

      if (!result?.ok || result.error || !syncedSession) {
        throw new Error(
          "The code was verified, but the AgriVision session could not be created. Check the Firebase project settings and try again."
        );
      }

      await firebaseSignOut(firebaseAuth).catch(() => undefined);
      window.location.replace("/dashboard");
    } catch (cause) {
      const code =
        cause && typeof cause === "object" && "code" in cause
          ? String(cause.code)
          : "";
      if (code === "auth/invalid-verification-code") {
        setErrorMsg("That verification code is incorrect. Check the SMS and try again.");
      } else if (code === "auth/code-expired") {
        setErrorMsg("That verification code expired. Request a new code and try again.");
      } else if (code === "auth/too-many-requests" || code === "auth/quota-exceeded") {
        setErrorMsg("Firebase temporarily limited verification attempts. Wait a while before trying again.");
      } else if (code === "auth/network-request-failed") {
        setErrorMsg("Network connection failed while verifying the code. Check your connection and try again.");
      } else if (code === "auth/captcha-check-failed") {
        setErrorMsg("Firebase could not verify the reCAPTCHA check. Refresh the page and request a new code.");
      } else {
        const safeCode = /^auth\/[a-z0-9-]+$/.test(code) ? ` (${code})` : "";
        setErrorMsg(`Phone sign-in failed${safeCode}. Please check the code and try again.`);
      }
      await firebaseSignOut(firebaseAuth).catch(() => undefined);
    } finally {
      setIsPhoneLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsEmailLoading(true);
    setErrorMsg(null);

    if (!email || !password) {
      setIsEmailLoading(false);
      setErrorMsg("Please enter both email address and password.");
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    try {
      // Attempt NextAuth credentials sign-in
      const res = await signIn("credentials", {
        email: cleanEmail,
        password,
        redirect: false,
      });

      if (!res?.ok || res.error) {
        setIsEmailLoading(false);
        setErrorMsg("Incorrect password or email. Please check your credentials or use Forgot Password to reset your password.");
        return;
      }

      const syncedSession = await syncUserFromSession();
      if (!syncedSession) {
        setIsEmailLoading(false);
        setErrorMsg("Sign-in completed, but your session could not be loaded. Please try again.");
        return;
      }

      setIsEmailLoading(false);
      setSuccessMessage(true);

      setTimeout(() => {
        window.location.replace(
          syncedSession.requiresProfileCompletion ? "/complete-profile" : "/dashboard"
        );
      }, 400);
    } catch {
      setIsEmailLoading(false);
      setErrorMsg("An unexpected sign-in error occurred. Please check your password and try again.");
    }
  };

  const handleQuickDemoLogin = async () => {
    setIsDemoLoading(true);
    setErrorMsg(null);

    try {
      const result = await signIn("demo-farm", {
        demo: "true",
        callbackUrl: "/dashboard",
        redirect: false,
      });
      const syncedSession = await syncUserFromSession();
      if (!result?.ok || result.error || !syncedSession) {
        setIsDemoLoading(false);
        setErrorMsg("The live demo could not be started. Please try again.");
        return;
      }
    } catch {
      setIsDemoLoading(false);
      setErrorMsg("The live demo could not be started. Please try again.");
      return;
    }

    setIsDemoLoading(false);
    setSuccessMessage(true);
    setTimeout(() => {
      window.location.replace("/dashboard");
    }, 400);
  };

  return (
    <div className="w-full max-w-md animate-fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-xl sm:shadow-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-8">
        {/* Header */}
        <div className="text-center mb-4 sm:mb-6">
          <h1 className="text-xl sm:text-2xl font-extrabold text-zinc-900 tracking-tight dark:text-white">
            Welcome Back
          </h1>
          <p className="text-xs text-zinc-600 mt-1 dark:text-zinc-400 font-medium">
            Sign in to access your smart farming dashboard
          </p>
        </div>

        {/* Quick Demo Login Preset Buttons */}
        <div className="mb-4 sm:mb-6 p-2.5 sm:p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl">
          <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 mb-1.5 flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5" /> Explore a read-only sample farm
          </div>
          <div>
            <button
              type="button"
              onClick={handleQuickDemoLogin}
              disabled={isDemoLoading}
              aria-busy={isDemoLoading}
              className="w-full min-h-[44px] touch-manipulation select-none py-2 px-3 text-xs font-bold bg-white dark:bg-zinc-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 rounded-lg hover:bg-emerald-100 active:bg-emerald-200 dark:hover:bg-zinc-700 dark:active:bg-zinc-600 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-wait disabled:opacity-70 shadow-sm"
            >
              {isDemoLoading ? "Opening demo farm…" : "Try Live Demo Farm"}
            </button>
          </div>
        </div>

        {/* Success Banner */}
        {successMessage && (
          <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-500/40 rounded-xl flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 animate-fade-in">
            <CheckCircle className="h-4 w-4 shrink-0" />
            Signed in successfully! Redirecting to dashboard...
          </div>
        )}

        {/* Method toggle */}
        <div
          role="tablist"
          aria-label="Sign-in method"
          className="mb-4 flex rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 shadow-inner shadow-black/5 dark:border-zinc-800 dark:bg-slate-950 sm:mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === "email"}
            onClick={() => {
              setLoginMethod("email");
              setErrorMsg(null);
              setSuccessMessage(false);
              confirmationResultRef.current = null;
              recaptchaVerifierRef.current?.clear();
              recaptchaVerifierRef.current = null;
              setPhoneCodeSent(false);
              setVerificationCode("");
            }}
            className={`flex h-10 min-h-10 flex-1 touch-manipulation select-none items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.99] ${
              loginMethod === "email"
                ? "bg-gradient-to-b from-emerald-900/80 to-emerald-950 text-emerald-50 shadow-[0_2px_12px_rgba(16,185,129,0.16)] ring-1 ring-inset ring-emerald-500/30"
                : "text-zinc-600 hover:bg-white/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-emerald-100"
            }`}
          >
            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Email</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === "phone"}
            onClick={() => {
              setLoginMethod("phone");
              setErrorMsg(null);
              setSuccessMessage(false);
            }}
            className={`flex h-10 min-h-10 flex-1 touch-manipulation select-none items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.99] ${
              loginMethod === "phone"
                ? "bg-gradient-to-b from-emerald-900/80 to-emerald-950 text-emerald-50 shadow-[0_2px_12px_rgba(16,185,129,0.16)] ring-1 ring-inset ring-emerald-500/30"
                : "text-zinc-600 hover:bg-white/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-emerald-100"
            }`}
          >
            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Phone OTP</span>
          </button>
        </div>

        {/* Email Login Form */}
        {loginMethod === "email" && (
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="text-xs font-bold text-zinc-700 mb-1.5 block dark:text-zinc-300">
                Email Address
              </label>
              <Input
                type="email"
                id="login-email"
                required
                placeholder="farmer@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="h-4 w-4" />}
                className="min-h-[44px] text-base touch-manipulation sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="login-password" className="text-xs font-bold text-zinc-700 mb-1.5 block dark:text-zinc-300">
                Password
              </label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  id="login-password"
                  required
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  icon={<Lock className="h-4 w-4" />}
                  className="min-h-[44px] pr-12 text-base touch-manipulation sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-600 active:bg-zinc-100 dark:active:bg-zinc-800 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                Stay signed in for up to 30 days
              </span>
              <Link
                href="/forgot-password"
                className="inline-flex min-h-11 touch-manipulation items-center text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
              >
                Forgot Password?
              </Link>
            </div>

            {/* Error Banner with Forgot Password Link */}
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1.5 text-xs font-bold text-rose-600 animate-fade-in dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-400">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
                {errorMsg.toLowerCase().includes("incorrect") && (
                  <div className="pt-1 text-right">
                    <Link
                      href="/forgot-password"
                      className="inline-block text-[11px] font-extrabold text-emerald-700 underline hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200"
                    >
                      🔑 Reset your password via Forgot Password →
                    </Link>
                  </div>
                )}
              </div>
            )}

            <Button type="submit" className="min-h-12 w-full touch-manipulation font-bold cursor-pointer" size="lg" disabled={isEmailLoading} aria-busy={isEmailLoading}>
              {isEmailLoading ? "Signing In..." : "Sign In"}
              <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </form>
        )}

        {loginMethod === "phone" && (
          <div className="space-y-4">
            {errorMsg && (
              <div
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            <div>
              <label htmlFor="login-phone" className="mb-1.5 block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Mobile number
              </label>
              <PhoneNumberInput
                id="login-phone"
                value={phoneNumber}
                onChange={setPhoneNumber}
                disabled={phoneCodeSent || isPhoneLoading}
                placeholder="Mobile number"
              />
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                Select your country, then enter your mobile number.
              </p>
            </div>

            {!isFirebasePhoneAuthConfigured && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                Add the Firebase web configuration to <code>.env.local</code> and enable Phone sign-in in Firebase Authentication to send real SMS codes.
              </div>
            )}

            <label className="flex items-start gap-2 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              <input
                type="checkbox"
                checked={smsConsent}
                onChange={(event) => setSmsConsent(event.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                I agree to receive one SMS verification code. Standard message rates may apply.
              </span>
            </label>

            <div ref={recaptchaContainerRef} />

            {!phoneCodeSent ? (
              <Button
                type="button"
                onClick={handleSendPhoneCode}
                disabled={isPhoneLoading}
                aria-busy={isPhoneLoading}
                className="min-h-12 w-full touch-manipulation font-bold"
                size="lg"
              >
                {isPhoneLoading ? "Sending code…" : "Send verification code"}
              </Button>
            ) : (
              <form onSubmit={handleVerifyPhoneCode} className="space-y-3">
                <p
                  className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                  role="status"
                >
                  Verification code sent to {phoneNumber}. Enter the 6-digit code below and select Verify to sign in.
                </p>
                <div>
                  <label htmlFor="login-verification-code" className="mb-1.5 block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                    6-digit verification code
                  </label>
                  <Input
                    id="login-verification-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    placeholder="Enter code from SMS"
                    value={verificationCode}
                    onChange={(event) =>
                      setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    icon={<Lock className="h-4 w-4" />}
                    className="min-h-[44px] text-base tracking-[0.25em] touch-manipulation sm:text-sm"
                  />
                  <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Code sent to {phoneNumber}.
                  </p>
                </div>
                <Button type="submit" disabled={isPhoneLoading} aria-busy={isPhoneLoading} className="min-h-12 w-full touch-manipulation font-bold" size="lg">
                  {isPhoneLoading ? "Verifying…" : "Verify code and sign in"}
                </Button>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={handleSendPhoneCode}
                    disabled={isPhoneLoading || resendSeconds > 0}
                    className="inline-flex min-h-11 touch-manipulation items-center font-semibold text-emerald-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-emerald-300"
                  >
                    {resendSeconds > 0 ? `Resend in 0:${String(resendSeconds).padStart(2, "0")}` : "Resend code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      confirmationResultRef.current = null;
                      recaptchaVerifierRef.current?.clear();
                      recaptchaVerifierRef.current = null;
                      setPhoneCodeSent(false);
                      setResendSeconds(0);
                      setVerificationCode("");
                      setErrorMsg(null);
                    }}
                    disabled={isPhoneLoading}
                    className="inline-flex min-h-11 touch-manipulation items-center font-semibold text-zinc-500 hover:underline disabled:opacity-50"
                  >
                    Change number
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Divider */}
        <div className="flex items-center gap-3 my-4 sm:my-6">
          <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
          <span className="text-xs text-zinc-500 font-medium dark:text-zinc-400">or</span>
          <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
        </div>

        {/* Google SSO */}
        <Button
          type="button"
          variant="outline"
          className="w-full font-bold cursor-pointer min-h-12 touch-manipulation"
          size="lg"
          disabled={isGoogleLoading}
          aria-busy={isGoogleLoading}
          onClick={async () => {
            if (googleProviderStatus === "unavailable") {
              setErrorMsg("Google sign-in is not configured. Add a valid Google OAuth Web client ID and secret, then restart the app.");
              return;
            }
            setIsGoogleLoading(true);
            setErrorMsg(null);
            const result = await startGoogleSignIn();
            if (!result.ok) {
              setIsGoogleLoading(false);
              setErrorMsg(
                result.reason === "timeout"
                  ? "Google sign-in took too long to start. Check your connection, or continue with Email / Phone OTP."
                  : "Google sign-in could not be started. Check the Google OAuth Web client configuration."
              );
              return;
            }
            window.location.assign(result.url);
          }}
        >
          <Globe className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          {isGoogleLoading ? "Connecting to Google…" : "Continue with Google"}
        </Button>
        {/* Sign up link */}
        <p className="text-center text-xs text-zinc-600 mt-4 sm:mt-6 dark:text-zinc-400 font-medium">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="inline-flex min-h-11 touch-manipulation items-center font-bold text-emerald-700 hover:underline dark:text-emerald-300"
          >
            Create Account
          </Link>
        </p>
      </div>
    </div>
  );
}

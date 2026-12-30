
"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!token) {
      setMessage("Invalid or missing reset link.");
      return;
    }

    if (password.length < 8 || password.length > 72) {
      setMessage("Password must be between 8 and 72 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Password reset failed.");
        return;
      }

      setSuccess(true);
      setMessage(data.message);
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-vh-100 d-flex align-items-center justify-content-center bg-dark text-white p-3">
      <div
        className="card border border-secondary bg-black text-white shadow-lg"
        style={{ width: "100%", maxWidth: "440px", borderRadius: "18px" }}
      >
        <div className="card-body p-4 p-md-5">
          <div className="text-center mb-4">
            <h2 className="fw-bold text-info">JARVIS.AI</h2>
            <p className="text-secondary mb-0">Account Security</p>
          </div>

          <h4 className="text-center mb-2">Reset Password</h4>

          <p className="text-secondary text-center small mb-4">
            Create a new secure password for your account.
          </p>

          {!success ? (
            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label">New Password</label>
                <input
                  type="password"
                  className="form-control bg-dark text-white border-secondary"
                  placeholder="Enter new password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  maxLength={72}
                  required
                  autoComplete="new-password"
                />
              </div>

              <div className="mb-3">
                <label className="form-label">Confirm Password</label>
                <input
                  type="password"
                  className="form-control bg-dark text-white border-secondary"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  maxLength={72}
                  required
                  autoComplete="new-password"
                />
              </div>

              {message && (
                <div className="alert alert-danger py-2 small">
                  {message}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-info w-100 fw-semibold"
                disabled={loading || !token}
              >
                {loading ? "Updating Password..." : "Update Password"}
              </button>
            </form>
          ) : (
            <div className="text-center">
              <div className="text-success fs-1 mb-3">✓</div>
              <p className="text-success">{message}</p>

              <button
                className="btn btn-info w-100"
                onClick={() => router.push("/login")}
              >
                Go to Login
              </button>
            </div>
          )}

          {!token && !success && (
            <p className="text-warning small mt-3 mb-0 text-center">
              Reset token is missing. Please request a new password reset link.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-vh-100 bg-dark text-white d-flex align-items-center justify-content-center">
          Loading...
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}

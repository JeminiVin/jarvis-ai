
"use client";

import { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setMessage("");
    setSuccess(false);

    try {
      setLoading(true);

      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Something went wrong.");
        return;
      }

      setSuccess(true);
      setMessage(data.message);
    } catch {
      setMessage("Unable to send reset link. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-vh-100 bg-dark text-white d-flex align-items-center justify-content-center p-3">
      <div
        className="card bg-black text-white border border-secondary shadow-lg"
        style={{ width: "100%", maxWidth: "440px", borderRadius: "18px" }}
      >
        <div className="card-body p-4 p-md-5">
          <div className="text-center mb-4">
            <h2 className="fw-bold text-info">JARVIS.AI</h2>
            <p className="text-secondary small">Account Recovery</p>
          </div>

          <h4 className="text-center mb-2">Forgot Password?</h4>

          <p className="text-secondary text-center small mb-4">
            Enter your registered email address. We will send you a password
            reset link.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label">Email Address</label>

              <input
                type="email"
                className="form-control bg-dark text-white border-secondary"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                required
              />
            </div>

            {message && (
              <div
                className={`alert ${
                  success ? "alert-success" : "alert-danger"
                } py-2 small`}
                role="status"
              >
                {message}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-info w-100 fw-semibold"
              disabled={loading}
            >
              {loading ? "Sending Reset Link..." : "Send Reset Link"}
            </button>
          </form>

          <div className="text-center mt-4">
            <Link
              href="/login"
              className="text-info text-decoration-none small"
            >
              ← Back to Login
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

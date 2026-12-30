
"use client";

import { useState, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./login.module.css";

export default function LoginPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: form.email.trim(),
          password: form.password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || "Login failed.");
      }

      // Verify the new session before redirecting.
      const sessionResponse = await fetch("/api/auth/me", {
        cache: "no-store",
      });

      if (!sessionResponse.ok) {
        throw new Error("Login succeeded, but session verification failed.");
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.brand}>
          <div className={styles.logo}>J</div>
          <h1>JARVIS<span>.AI</span></h1>
          <p>PERSONAL INTELLIGENCE SYSTEM</p>
        </header>

        <section className={styles.card}>
          <div className={styles.heading}>
            <h2>Welcome Back</h2>
            <p>
              Sign in to access your personal JARVIS intelligence system.
            </p>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label htmlFor="email">EMAIL ADDRESS</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="password">PASSWORD</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />
            </div>

            <div className={styles.forgot}>
              <Link href="/forgot-password">Forgot password?</Link>
            </div>

            {error && (
              <div className={`${styles.message} ${styles.error}`}>
                {error}
              </div>
            )}

            <button
              className={styles.submit}
              type="submit"
              disabled={loading}
            >
              {loading ? "AUTHENTICATING..." : "LOGIN TO JARVIS"}
            </button>
          </form>

          <p className={styles.signup}>
            Don't have an account?{" "}
            <Link href="/signup">Create Account</Link>
          </p>
        </section>

        <footer className={styles.footer}>
          JARVIS.AI · PERSONAL INTELLIGENCE SYSTEM
        </footer>
      </div>
    </main>
  );
}

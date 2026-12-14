"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) setHasRecoverySession(Boolean(data.session));
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || session) {
        setHasRecoverySession(true);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const updatePassword = async () => {
    setErrorMessage("");
    setMessage("");

    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setSaving(true);

    const { error } = await supabase.auth.updateUser({ password });

    setSaving(false);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setMessage("Password updated. You can return to Mission Control and log in.");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-white">
      <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-6">
        <h1 className="mb-2 text-xl font-bold">Reset Mission Control Password</h1>
        <div className="mb-5 text-sm text-slate-400">
          Choose a new password for your Mission Control account.
        </div>

        {!hasRecoverySession && !message && (
          <div className="mb-4 rounded bg-amber-950 p-3 text-sm text-amber-200">
            Open this page from the password-reset or invitation link in your email.
          </div>
        )}

        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password"
          className="mb-3 w-full rounded border border-slate-700 bg-slate-800 p-2"
        />

        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirm new password"
          className="mb-3 w-full rounded border border-slate-700 bg-slate-800 p-2"
        />

        {errorMessage && (
          <div className="mb-3 rounded bg-red-950 p-2 text-sm text-red-200">
            {errorMessage}
          </div>
        )}

        {message && (
          <div className="mb-3 rounded bg-emerald-950 p-2 text-sm text-emerald-200">
            {message}
          </div>
        )}

        <button
          type="button"
          onClick={updatePassword}
          disabled={saving || !hasRecoverySession}
          className="w-full rounded bg-emerald-700 p-2 font-semibold hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Updating..." : "Update Password"}
        </button>

        <button
          type="button"
          onClick={() => {
            window.location.href = "/";
          }}
          className="mt-3 w-full rounded bg-slate-700 p-2 text-sm hover:bg-slate-600"
        >
          Back to Mission Control
        </button>
      </div>
    </main>
  );
}

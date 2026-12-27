"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Mail, ArrowRight } from "lucide-react";
import { requestPortalLink, type RequestLinkState } from "@/lib/actions/portal";
import TurnstileWidget from "@/components/TurnstileWidget";

const initialState: RequestLinkState = {};

export default function PortalLoginForm({ google, googleFailed }: { google: boolean; googleFailed: boolean }) {
  const [state, formAction, pending] = useActionState(requestPortalLink, initialState);
  const [turnstileToken, setTurnstileToken] = useState("");
  const captchaConfigured = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-16 sm:px-6">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2.5">
          <span className="brand-gradient flex h-9 w-9 items-center justify-center rounded-lg font-display text-base font-semibold text-white">
            U
          </span>
          <span className="font-display text-base font-semibold tracking-tight">
            <span className="text-accent">The Unique</span> Choice
          </span>
        </Link>

        <div className="glass-strong rounded-2xl p-8 text-center">
          <div className="brand-gradient mx-auto flex h-11 w-11 items-center justify-center rounded-xl text-white">
            <Mail size={20} />
          </div>
          <h1 className="font-display mt-4 text-xl font-semibold">Client Portal</h1>
          <p className="mt-2 text-sm text-muted">
            Enter your account email and we&apos;ll send you a sign-in link — no password needed.
          </p>

          {state?.message ? (
            <p className="mt-6 rounded-lg bg-accent/10 px-4 py-3 text-sm text-accent">{state.message}</p>
          ) : (
            <form action={formAction} className="mt-6 space-y-4 text-left">
              <input
                type="email"
                name="email"
                required
                autoFocus
                aria-label="you@company.com"
                placeholder="you@company.com"
                className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
              <input type="hidden" name="turnstileToken" value={turnstileToken} />
              <TurnstileWidget onVerify={setTurnstileToken} />
              {state?.error && <p className="text-sm text-red-500">{state.error}</p>}
              <button
                type="submit"
                disabled={pending || (captchaConfigured && !turnstileToken)}
                className="btn-primary w-full"
              >
                {pending ? "Sending..." : "Send sign-in link"}
                {!pending && <ArrowRight size={16} />}
              </button>
            </form>
          )}

          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a sign-in step that leaves the site, not a page */}
          {google && !state?.message && <a href="/api/google-sign-in/start" className="btn-secondary mt-3 w-full">Sign in with Google</a>}
          {googleFailed && <p role="alert" className="mt-3 text-sm text-red-600">Google sign-in did not work. Please try again or use your email.</p>}

          {state?.notRegistered && (
            <Link href="/portal/register" className="btn-primary mt-4 w-full">
              Create an account
              <ArrowRight size={16} />
            </Link>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-muted">
          Don&apos;t have an account?{" "}
          <Link href="/portal/register" className="font-medium text-accent hover:underline">
            Register
          </Link>
        </p>
      </div>
    </main>
  );
}

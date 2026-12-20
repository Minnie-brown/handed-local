"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { isLive, supabaseClient } from "@/lib/store-context";
import { errorText } from "@/lib/util";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="card loading">Loading…</div>}>
      <Login />
    </Suspense>
  );
}

function safeNext(v: string | null) {
  // Only paths on this site (no "//other-site" or "/\\other-site" tricks).
  return v && /^\/(?![\/\\])[^\s\\]*$/.test(v) ? v : "/";
}

function Login() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState<"signin" | "signup">(params.get("mode") === "signup" ? "signup" : "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!isLive)
    return (
      <div className="card f auth">
        <h2 className="sec" style={{ margin: 0 }}>Demo mode</h2>
        <p style={{ margin: 0 }}>
          Accounts turn on once the app is connected to Supabase. In demo mode you&apos;re already signed in as a buyer, and you can act as any shop from the Seller hub.
        </p>
        <Link className="btn" href={next}>Continue</Link>
      </div>
    );

  const sb = supabaseClient()!;
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}${next}` : undefined;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        if (!data.session) {
          setInfo("Check your email for a link to confirm your account, then come back here.");
          return;
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      router.push(next);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function magicLink() {
    if (!email.trim()) return setErr("Type your email first.");
    setBusy(true);
    setErr(null);
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } });
    setBusy(false);
    if (error) setErr(errorText(error));
    else setInfo("We emailed you a sign-in link. Open it on this device.");
  }

  return (
    <form className="card f auth" onSubmit={submit}>
      <div className="chips">
        <button type="button" className={`chip ${mode === "signin" ? "on" : ""}`} onClick={() => setMode("signin")}>Sign in</button>
        <button type="button" className={`chip ${mode === "signup" ? "on" : ""}`} onClick={() => setMode("signup")}>Create account</button>
      </div>
      {mode === "signup" && (
        <label>Your name (shown to makers)<input required maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="First name and last initial" /></label>
      )}
      <label>Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" required minLength={mode === "signup" ? 10 : 8} maxLength={128} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {err && <div className="err">{err}</div>}
      {info && <div className="note">{info}</div>}
      <button className="btn hot" type="submit" disabled={busy}>{mode === "signup" ? "Create account" : "Sign in"}</button>
      {mode === "signin" && (
        <button className="btn alt" type="button" disabled={busy} onClick={magicLink}>Email me a sign-in link instead</button>
      )}
    </form>
  );
}

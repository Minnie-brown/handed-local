"use client";

// Admins confirm it's really them with a 6-digit code from an authenticator app
// (Google Authenticator, Microsoft Authenticator, 1Password, Authy...). The first time,
// they scan a QR code to link the app. Without the code, admin powers stay locked.
import { useEffect, useState } from "react";
import { supabaseClient } from "@/lib/store-context";
import { errorText } from "@/lib/util";

type Setup = { factorId: string; qr: string; secret: string };

export function AdminTwoStep() {
  const sb = supabaseClient();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!sb) return;
    (async () => {
      const { data, error } = await sb.auth.mfa.listFactors();
      if (error) setErr(errorText(error));
      const ready = data?.totp?.find((f) => f.status === "verified");
      if (ready) setFactorId(ready.id);
      setLoading(false);
    })();
  }, [sb]);

  if (!sb) return null;

  async function startSetup() {
    setBusy(true);
    setErr(null);
    try {
      // Clear any half-finished setup first, so a fresh QR code can be made.
      const { data: list } = await sb!.auth.mfa.listFactors();
      for (const f of list?.all ?? []) if (f.status !== "verified") await sb!.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await sb!.auth.mfa.enroll({ factorType: "totp", friendlyName: "Handed Local admin" });
      if (error) throw error;
      setSetup({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    const id = setup?.factorId ?? factorId;
    if (!id) return;
    setBusy(true);
    setErr(null);
    const { error } = await sb!.auth.mfa.challengeAndVerify({ factorId: id, code: code.replace(/\s/g, "") });
    if (error) {
      setBusy(false);
      setErr("That code didn't work. Codes change every 30 seconds, so type the newest one.");
      return;
    }
    window.location.reload();
  }

  const codeForm = (
    <form className="f" onSubmit={verify} style={{ gap: 10 }}>
      <label>
        6-digit code from your authenticator app
        <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required value={code} onChange={(e) => setCode(e.target.value)} />
      </label>
      <button className="btn" disabled={busy}>{busy ? "Checking…" : "Confirm"}</button>
    </form>
  );

  return (
    <div className="card f auth">
      <h2 className="sec" style={{ margin: 0 }}>Confirm it&apos;s you</h2>
      {loading ? (
        <p style={{ margin: 0 }}>Loading…</p>
      ) : factorId && !setup ? (
        <>
          <p style={{ margin: 0 }}>Reviewing shops needs your 2-step code each time you sign in. Open your authenticator app and type the code for Handed Local.</p>
          {codeForm}
        </>
      ) : setup ? (
        <>
          <p style={{ margin: 0 }}>
            <strong>Step 1.</strong> Open an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or 1Password), tap <strong>+</strong> and scan this code.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="QR code to link your authenticator app" width={200} height={200} style={{ alignSelf: "center", background: "#fff", padding: 8, borderRadius: 8 }} />
          <p style={{ margin: 0 }}>
            Can&apos;t scan? Choose &quot;enter a setup key&quot; in the app and type: <code style={{ wordBreak: "break-all" }}>{setup.secret}</code>
          </p>
          <p style={{ margin: 0 }}><strong>Step 2.</strong> Type the 6-digit code the app shows.</p>
          {codeForm}
        </>
      ) : (
        <>
          <p style={{ margin: 0 }}>
            For safety, reviewing shops needs 2-step sign-in: a password <em>and</em> a 6-digit code from an app on your phone. Even if someone learned your password, they couldn&apos;t approve shops.
          </p>
          <p style={{ margin: 0 }}>It takes about 2 minutes, one time.</p>
          <button className="btn" disabled={busy} onClick={startSetup}>{busy ? "Starting…" : "Turn on 2-step sign-in"}</button>
        </>
      )}
      {err && <div className="err">{err}</div>}
    </div>
  );
}

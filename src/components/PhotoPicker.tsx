"use client";

import { useRef, useState } from "react";
import { shrinkPhoto } from "@/lib/image";
import { useApp } from "@/lib/store-context";
import { errorText } from "@/lib/util";

/** A button that lets a maker pick a photo from their phone or computer, then uploads it. */
export function PhotoPicker({
  sellerId, label, onUploaded, className = "btn alt small",
}: {
  sellerId: string;
  label: string;
  onUploaded: (url: string) => Promise<void> | void;
  className?: string;
}) {
  const { store, toast } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const photo = await shrinkPhoto(file);
      const url = await store.uploadPhoto(sellerId, photo);
      await onUploaded(url);
    } catch (err) {
      toast(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
      <button type="button" className={className} disabled={busy} onClick={() => input.current?.click()}>
        {busy ? "Uploading…" : label}
      </button>
    </>
  );
}

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "@/components/icons";
import { Button, ErrorText } from "@/components/ui";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, passcode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Login failed");
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const input =
    "min-h-[50px] rounded-2xl border-[1.5px] border-line bg-card px-4 text-base font-medium text-ink outline-none placeholder:text-muted focus:border-brand-teh";
  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-[28px] bg-sheet p-5 text-ink shadow-[0_20px_50px_rgba(90,25,5,0.35)]"
    >
      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        Your name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="nickname"
          placeholder="What the group calls you"
          maxLength={24}
          className={input}
          required
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        Group passcode
        <input
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="From the group chat"
          className={input}
          required
        />
      </label>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" variant="inverse" size="lg" disabled={busy} className="mt-1">
        {busy ? "Checking…" : "Jom masuk"}
        {!busy && <ArrowRight size={20} className="text-inverse-icon" />}
      </Button>
    </form>
  );
}

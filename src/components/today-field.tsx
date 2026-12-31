"use client";

import { useEffect, useRef } from "react";

/** A date input that starts on today in the reader's own time zone, which the server can't know. */
export function TodayField({ label, name }: { label: string; name: string }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    if (input.current && !input.current.value) {
      input.current.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    }
  }, []);
  return (
    <label className="block">
      <span className="mb-1 block font-medium">{label}</span>
      <input ref={input} type="date" name={name} required className="field" />
    </label>
  );
}

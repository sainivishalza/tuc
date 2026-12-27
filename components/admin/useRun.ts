"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/** Runs an action, shows its message and refreshes the page. */
export function useRun() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const run = (work: () => Promise<string | null | void>) =>
    startTransition(async () => {
      try {
        setMessage((await work()) ?? null);
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "Something went wrong.");
      }
      router.refresh();
    });
  return { message, isPending, run, clear: () => setMessage(null) };
}

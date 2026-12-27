"use client";

import { useState, useTransition } from "react";
import { answerAlert } from "@/lib/actions/alerts";

export default function AlertAnswer({ token, confirmed }: { token: string; confirmed: boolean }) {
  const [message, setMessage] = useState(confirmed ? "This alert is on." : "");
  const [done, setDone] = useState(confirmed);
  const [stopped, setStopped] = useState(false);
  const [isPending, startTransition] = useTransition();
  const answer = (what: "confirm" | "stop") =>
    startTransition(async () => {
      const { ok } = await answerAlert(token, what);
      if (ok) (what === "stop" ? setStopped : setDone)(true);
      setMessage(!ok ? "Something went wrong. Please try again." : what === "stop" ? "Stopped. We will not write again." : "Confirmed. This alert is on.");
    });
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      {!done && !stopped && <button type="button" disabled={isPending} onClick={() => answer("confirm")} className="btn-primary">Confirm</button>}
      {!stopped && <button type="button" disabled={isPending} onClick={() => answer("stop")} className="btn-secondary">Stop these emails</button>}
      {message && <p role="status" className="w-full text-sm">{message}</p>}
    </div>
  );
}

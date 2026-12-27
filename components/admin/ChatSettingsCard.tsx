"use client";

import { useState, useTransition } from "react";
import { setChatEnabled, type ChatLine } from "@/lib/actions/aiChat";
import { Button, Card } from "@/components/admin/ui";

export default function ChatSettingsCard({ enabled, lines }: { enabled: boolean; lines: ChatLine[] }) {
  const [on, setOn] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const toggle = () =>
    startTransition(async () => {
      const result = await setChatEnabled(!on);
      setError(result.error ?? null);
      if (!result.error) setOn(!on);
    });

  return (
    <Card className="flex max-w-2xl flex-col gap-3">
      <h3 className="font-admin-display text-sm font-semibold text-gray-900">Website chat box</h3>
      <p className="text-sm text-gray-600">{on ? "Visitors can see the chat box on the public site." : "The chat box is off. Visitors do not see it."}</p>
      <div><Button size="sm" variant={on ? "secondary" : "primary"} disabled={isPending} onClick={toggle}>{on ? "Switch off" : "Switch on"}</Button></div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {lines.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-gray-700">Latest chat messages</summary>
          <ul className="mt-2 flex max-h-80 flex-col gap-2 overflow-y-auto text-xs">
            {lines.map((line) => (
              <li key={line.id} dir="auto" className={line.role === "user" ? "text-gray-900" : "text-gray-500"}>
                <span className="font-semibold">{line.role === "user" ? "Visitor" : "AI"} · {line.session_id.slice(0, 6)}:</span> {line.body}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

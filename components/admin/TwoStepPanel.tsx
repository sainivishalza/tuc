"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { disableTwoStep, enableTwoStep, startTwoStep } from "@/lib/actions/twoStep";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export default function TwoStepPanel({ on }: { on: boolean }) {
  const router = useRouter();
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const run = (work: () => Promise<{ error?: string }>, done: string) =>
    startTransition(async () => {
      const result = await work();
      setMessage(result.error ?? done);
      if (!result.error) {
        setSetup(null);
        setCode("");
        router.refresh();
      }
    });
  const codeField = (
    <div>
      <label className={labelClass} htmlFor="two-step-code">6-digit code from your app</label>
      <input id="two-step-code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} />
    </div>
  );

  return (
    <Card className="flex max-w-xl flex-col gap-3">
      <p className="text-sm text-gray-700">{on ? "2-step login is on. Signing in needs your password and a code from your phone." : "2-step login is off. Turn it on so a stolen password is not enough to get in."}</p>
      {on ? (
        <>
          {codeField}
          <div><Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(() => disableTwoStep(code), "2-step login is off.")}>Switch off</Button></div>
        </>
      ) : setup ? (
        <>
          <p className="text-sm text-gray-600">In Google Authenticator or a similar app, add an account with this setup key:</p>
          <p className="break-all rounded-xl bg-gray-100 px-3 py-2 font-mono text-sm text-gray-900">{setup.secret.match(/.{4}/g)?.join(" ")}</p>
          <p className="text-xs text-gray-500">On the phone itself you can <a href={setup.uri} className="underline">open it in the app</a>.</p>
          {codeField}
          <div><Button size="sm" disabled={isPending} onClick={() => run(() => enableTwoStep(setup.secret, code), "2-step login is on.")}>Confirm and switch on</Button></div>
        </>
      ) : (
        <div><Button size="sm" disabled={isPending} onClick={() => startTransition(async () => setSetup(await startTwoStep()))}>Set up</Button></div>
      )}
      {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      <p className="text-xs text-gray-500">Lost your phone? In Supabase, open platform_settings and clear admin_totp_secret.</p>
    </Card>
  );
}

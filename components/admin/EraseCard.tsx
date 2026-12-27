"use client";

import { useState } from "react";
import { erasePerson } from "@/lib/actions/myData";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export default function EraseCard() {
  const [email, setEmail] = useState("");
  const { message, isPending, run } = useRun();
  return (
    <Card>
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-gray-900">Delete a person&apos;s details</summary>
        <p className="mt-2 max-w-2xl text-sm text-gray-600">Removes the account, emails, calls, alerts and newsletter sign-up, and takes the name off their requests. Shipments stay. This cannot be undone.</p>
        <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (confirm(`Delete the details of ${email}? This cannot be undone.`)) run(async () => (await erasePerson(email)).message); }}>
          <div><label className={labelClass} htmlFor="erase-email">Email address</label><input id="erase-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} /></div>
          <Button size="sm" type="submit" variant="danger" disabled={isPending}>Delete details</Button>
        </form>
      </details>
      {message && <p role="status" className="mt-2 text-sm text-gray-800">{message}</p>}
    </Card>
  );
}

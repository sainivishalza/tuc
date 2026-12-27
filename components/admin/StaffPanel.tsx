"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addStaff, setStaffActive, type StaffMember } from "@/lib/actions/staff";
import { Badge, Button, Card, inputClass, labelClass } from "@/components/admin/ui";

export default function StaffPanel({ staff }: { staff: StaffMember[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const field = (key: keyof typeof form, label: string, type: string) => (
    <div>
      <label className={labelClass} htmlFor={`staff-${key}`}>{label}</label>
      <input id={`staff-${key}`} type={type} autoComplete="off" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass} />
    </div>
  );

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      {staff.map((s) => (
        <Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-sm font-semibold text-gray-900">{s.name} <Badge tone={s.active ? "success" : "neutral"}>{s.active ? "Active" : "Off"}</Badge></p>
            <p className="text-xs text-gray-500">{s.email}</p>
          </div>
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => startTransition(async () => { await setStaffActive(s.id, !s.active); router.refresh(); })}>{s.active ? "Switch off" : "Switch on"}</Button>
        </Card>
      ))}
      <Card className="flex flex-col gap-3">
        <h3 className="font-admin-display text-sm font-semibold text-gray-900">Add a staff member</h3>
        {field("name", "Name", "text")}
        {field("email", "Email", "email")}
        {field("password", "Password (at least 10 characters)", "password")}
        <div><Button size="sm" disabled={isPending} onClick={() => startTransition(async () => { const r = await addStaff(form.name, form.email, form.password); setMessage(r.error ?? `Added. Setup key for their authenticator app, shown only now: ${r.setupKey?.match(/.{4}/g)?.join(" ")}. They need its 6-digit code to sign in.`); if (!r.error) { setForm({ name: "", email: "", password: "" }); router.refresh(); } })}>Add</Button></div>
        {message && <p role="status" className="text-sm text-gray-800">{message}</p>}
      </Card>
    </div>
  );
}

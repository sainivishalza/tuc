"use client";

import { useEffect, useState } from "react";
import { getTemplates, type ReplyTemplate } from "@/lib/actions/templates";
import { fillTemplate } from "@/lib/crm/tasks";
import { inputClass } from "@/components/admin/ui";

/** Puts a saved reply in the message box. Shows nothing until there is one to pick. */
export default function TemplatePicker({ name, onPick }: { name: string; onPick: (body: string) => void }) {
  const [templates, setTemplates] = useState<ReplyTemplate[]>([]);
  useEffect(() => {
    getTemplates().then(setTemplates).catch(() => {});
  }, []);
  if (!templates.length) return null;
  return (
    <select aria-label="Use a saved reply" value="" className={`${inputClass} py-1.5`} onChange={(e) => { const t = templates.find((x) => x.id === e.target.value); if (t) onPick(fillTemplate(t.body, name)); }}>
      <option value="">Use a saved reply…</option>
      {templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
    </select>
  );
}

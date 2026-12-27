"use client";

import { useState } from "react";
import Image from "next/image";
import type { SupplierProduct } from "@/lib/supabase/types";
import { draftPhotoText, draftTranslation, savePhotoTexts, saveTranslations } from "@/lib/actions/productTexts";
import { translationFor } from "@/lib/productText";
import { localeNames, locales } from "@/lib/i18n";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, inputClass, labelClass } from "@/components/admin/ui";

const OTHERS = locales.filter((l) => l !== "en");
const blank = { title: "", description: "" };

export default function ProductTextsPanel({ product }: { product: SupplierProduct }) {
  const [texts, setTexts] = useState<Record<string, { title: string; description: string }>>(() => Object.fromEntries(OTHERS.map((l) => [l, translationFor(product, l) ?? blank])));
  const [alts, setAlts] = useState<Record<string, string>>(product.image_alts ?? {});
  const { message, isPending, run } = useRun();
  const change = (l: string, patch: Partial<typeof blank>) => setTexts((all) => ({ ...all, [l]: { ...(all[l] ?? blank), ...patch } }));
  const outdated = Object.keys(product.translations?.texts ?? {}).length > 0 && !OTHERS.some((l) => translationFor(product, l));
  return (
    <>
      <Card className="flex max-w-3xl flex-col gap-3">
        <h2 className="font-admin-display text-base font-semibold text-gray-900">Other languages</h2>
        <p className="text-sm text-gray-600">AI writes a draft. Read it, correct it and save. Only saved texts show on the site.</p>
        {outdated && <p className="text-sm font-semibold text-amber-700">The original text changed, so the old translations are no longer shown.</p>}
        {OTHERS.map((l) => (
          <details key={l} open={!!texts[l]?.title}>
            <summary className="cursor-pointer text-sm font-semibold text-gray-900">{localeNames[l]}{texts[l]?.title ? "" : " (none)"}</summary>
            <div className="mt-2 flex flex-col gap-2">
              <div><label className={labelClass} htmlFor={`tt-${l}`}>Title</label><input id={`tt-${l}`} dir="auto" value={texts[l]?.title ?? ""} onChange={(e) => change(l, { title: e.target.value })} className={inputClass} /></div>
              <div><label className={labelClass} htmlFor={`td-${l}`}>Description</label><textarea id={`td-${l}`} dir="auto" rows={4} value={texts[l]?.description ?? ""} onChange={(e) => change(l, { description: e.target.value })} className={inputClass} /></div>
              <div><Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => { const draft = await draftTranslation(product.id, l); if (!draft) return "No AI service answered. Try again later."; change(l, draft); return "Draft written. Read it before you save."; })}>Write a draft</Button></div>
            </div>
          </details>
        ))}
        <div className="flex flex-wrap items-center gap-2"><Button size="sm" disabled={isPending} onClick={() => run(async () => (await saveTranslations(product.id, texts)).error ?? "Saved. These texts are on the site now.")}>Save languages</Button>{message && <p role="status" className="text-sm text-gray-800">{message}</p>}</div>
      </Card>
      {product.image_urls.length > 0 && (
        <Card className="flex max-w-3xl flex-col gap-3">
          <h2 className="font-admin-display text-base font-semibold text-gray-900">Photo descriptions</h2>
          <p className="text-sm text-gray-600">Read aloud to people who cannot see the photo, and used by search engines.</p>
          {product.image_urls.map((url, i) => (
            <div key={url} className="flex items-start gap-3">
              <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg"><Image src={url} alt="" fill sizes="56px" className="object-cover" /></span>
              <div className="min-w-0 flex-1"><label className={labelClass} htmlFor={`alt-${i}`}>Photo {i + 1}</label><input id={`alt-${i}`} maxLength={200} value={alts[url] ?? ""} onChange={(e) => setAlts({ ...alts, [url]: e.target.value })} className={inputClass} /></div>
              <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(async () => { const r = await draftPhotoText(product.id, url); if (r.text) setAlts((all) => ({ ...all, [url]: r.text! })); return r.error ?? "Draft written."; })}>Draft</Button>
            </div>
          ))}
          <div><Button size="sm" disabled={isPending} onClick={() => run(async () => (await savePhotoTexts(product.id, alts)).error ?? "Photo descriptions saved.")}>Save descriptions</Button></div>
        </Card>
      )}
    </>
  );
}

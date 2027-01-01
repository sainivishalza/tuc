import type { Dictionary } from "@/lib/i18n";
import { HEARD_FROM } from "@/lib/heardFrom";

/** Optional on every quote form. */
export default function HeardFrom({ t, value, onChange, className = "" }: { t: Dictionary["seo"]; value?: string; onChange?: (value: string) => void; className?: string }) {
  return (
    <label className={`block text-start text-sm font-medium ${className}`}>
      <span className="mb-1.5 block">{t.heardLabel}</span>
      <select name="heard_from" {...(onChange ? { value: value ?? "", onChange: (e) => onChange(e.target.value) } : { defaultValue: "" })} className="min-h-11 w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent sm:text-sm">
        <option value="">{t.heardChoose}</option>
        {HEARD_FROM.map(([saved, key]) => (
          <option key={saved} value={saved}>{t[key]}</option>
        ))}
      </select>
    </label>
  );
}

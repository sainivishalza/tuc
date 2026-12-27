"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { CheckCircle, Upload, X } from "lucide-react";
import { updateOwnSupplierProfile } from "@/lib/actions/supplierPortal";
import type { Supplier, SourcingCategory } from "@/lib/supabase/types";

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";
const labelClass = "mb-2 block text-sm font-medium";
const MAX_GALLERY_IMAGES = 6;

/** Same idea as the admin CategoryCheckboxes (components/admin/SupplierEditForm.tsx) —
 * kept as its own copy since this form lives in the public "glass" style
 * system, not the admin one. Feeds supplier_categories, which is what the
 * category-match notification email and the "matches your categories"
 * sourcing-requests board badge both read from. */
function CategoryCheckboxes({
  categories,
  selected,
  onChange,
}: {
  categories: SourcingCategory[];
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  }

  return (
    <div>
      <label className={labelClass}>Categories (used to match you to buyer requirements)</label>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {categories.map((c) => (
          <label key={c.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-surface">
            <input
              type="checkbox"
              checked={selected.has(c.id)}
              onChange={() => toggle(c.id)}
              className="h-4 w-4 rounded accent-accent"
            />
            {c.name}
          </label>
        ))}
      </div>
    </div>
  );
}

/** Same remove-then-add-more pattern as the admin GalleryManager
 * (components/admin/SupplierEditForm.tsx) — kept separate since this form
 * lives in the public "glass" style system, not the admin one. */
function GalleryManager({ images }: { images: string[] }) {
  const [kept, setKept] = useState<string[]>(images);
  const remainingSlots = Math.max(0, MAX_GALLERY_IMAGES - kept.length);

  return (
    <div>
      <label htmlFor="supplier-profile-form-1" className={labelClass}>Photo Gallery (up to {MAX_GALLERY_IMAGES} photos)</label>
      <input id="supplier-profile-form-1" type="hidden" name="existing_gallery_urls" value={JSON.stringify(kept)} />
      {kept.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {kept.map((url) => (
            <div key={url} className="group relative h-16 w-full">
              <Image src={url} alt="" fill sizes="96px" className="rounded-lg border border-border object-cover" />
              <button
                type="button"
                onClick={() => setKept((prev) => prev.filter((u) => u !== url))}
                aria-label="Remove photo"
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white shadow"
              >
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
      )}
      {remainingSlots > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {Array.from({ length: remainingSlots }).map((_, i) => (
            <input key={i} type="file" name={`gallery_${i}`} accept="image/png,image/jpeg,image/webp" className="text-[11px]" />
          ))}
        </div>
      )}
    </div>
  );
}

function FileField({
  name,
  label,
  hint,
  accept,
  currentUrl,
}: {
  name: string;
  label: string;
  hint: string;
  accept: string;
  currentUrl: string | null;
}) {
  const [fileName, setFileName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <label className={labelClass}>{label}</label>
      {currentUrl && (
        <a
          href={currentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-2 block text-[11px] text-accent underline underline-offset-2"
        >
          View current file
        </a>
      )}
      <button
        type="button"
        aria-label={fileName ? `${label}: ${fileName}` : label}
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-4 text-sm font-medium text-muted transition hover:border-accent/50 hover:text-foreground"
      >
        <Upload size={16} />
        {fileName || "Replace file"}
      </button>
      <input
        ref={inputRef}
        type="file"
        name={name}
        accept={accept}
        className="hidden"
        onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
      />
      <p className="mt-1 text-[11px] text-muted">{hint}</p>
    </div>
  );
}

export default function SupplierProfileForm({
  supplier,
  categories,
  selectedCategoryIds,
}: {
  supplier: Supplier;
  categories: SourcingCategory[];
  selectedCategoryIds: string[];
}) {
  const router = useRouter();
  const [categoryIds, setCategoryIds] = useState<Set<string>>(new Set(selectedCategoryIds));
  const formRef = useRef<HTMLFormElement>(null);
  const [companyName, setCompanyName] = useState(supplier.company_name);
  const [contactName, setContactName] = useState(supplier.contact_name);
  const [phone, setPhone] = useState(supplier.phone ?? "");
  const [productCategories, setProductCategories] = useState(supplier.product_categories ?? "");
  const [businessAddress, setBusinessAddress] = useState(supplier.business_address ?? "");
  const [country, setCountry] = useState(supplier.country ?? "");
  const [bio, setBio] = useState(supplier.bio ?? "");
  const [notes, setNotes] = useState(supplier.notes ?? "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaved(false);
    setSubmitting(true);
    const formData = formRef.current ? new FormData(formRef.current) : undefined;
    const result = await updateOwnSupplierProfile(
      {
        company_name: companyName,
        contact_name: contactName,
        phone,
        product_categories: productCategories,
        business_address: businessAddress,
        country,
        bio,
        notes,
        category_ids: Array.from(categoryIds),
      },
      formData
    );
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form method="post" ref={formRef} onSubmit={handleSubmit} className="glass-strong rounded-2xl p-6 sm:p-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="supplier-profile-form-2" className={labelClass}>Company Name *</label>
          <input id="supplier-profile-form-2" value={companyName} onChange={(e) => setCompanyName(e.target.value)} required className={inputClass} />
        </div>
        <div>
          <label htmlFor="supplier-profile-form-3" className={labelClass}>Contact Name *</label>
          <input id="supplier-profile-form-3" value={contactName} onChange={(e) => setContactName(e.target.value)} required className={inputClass} />
        </div>
        <div>
          <label htmlFor="supplier-profile-form-4" className={labelClass}>Email</label>
          <input id="supplier-profile-form-4" value={supplier.email} disabled className={`${inputClass} cursor-not-allowed opacity-60`} />
        </div>
        <div>
          <label htmlFor="supplier-profile-form-5" className={labelClass}>Phone / WhatsApp</label>
          <input id="supplier-profile-form-5" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="supplier-profile-form-6" className={labelClass}>Product Categories</label>
          <input id="supplier-profile-form-6"
            value={productCategories}
            onChange={(e) => setProductCategories(e.target.value)}
            placeholder="Electronics, Home & Kitchen"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="supplier-profile-form-7" className={labelClass}>Business Address</label>
          <input id="supplier-profile-form-7" value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="supplier-profile-form-8" className={labelClass}>Country</label>
          <input id="supplier-profile-form-8" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="China" className={inputClass} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="supplier-profile-form-9" className={labelClass}>Company Bio (shown publicly on your directory profile)</label>
          <textarea id="supplier-profile-form-9"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            placeholder="A short pitch buyers will see — what you make, your strengths, years in business, typical MOQ…"
            className={`resize-none ${inputClass}`}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="supplier-profile-form-10" className={labelClass}>Additional Notes</label>
          <textarea id="supplier-profile-form-10"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Anything else worth knowing about your business"
            className={`resize-none ${inputClass}`}
          />
        </div>
      </div>

      <div className="mt-6">
        <CategoryCheckboxes categories={categories} selected={categoryIds} onChange={setCategoryIds} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FileField
          name="business_license"
          label="Business License"
          hint="Image or PDF, up to 5MB"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          currentUrl={supplier.business_license_url && `/api/supplier-doc/${supplier.id}/license`}
        />
        <FileField
          name="visiting_card"
          label="Visiting / Business Card"
          hint="Image, up to 5MB"
          accept="image/png,image/jpeg,image/webp"
          currentUrl={supplier.visiting_card_url && `/api/supplier-doc/${supplier.id}/card`}
        />
        <FileField
          name="company_photo"
          label="Company Photo"
          hint="Storefront, office, or factory — image, up to 5MB"
          accept="image/png,image/jpeg,image/webp"
          currentUrl={supplier.company_photo_url}
        />
      </div>

      <div className="mt-6">
        <GalleryManager images={supplier.gallery_urls} />
      </div>

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}
      {saved && (
        <p className="mt-4 flex items-center gap-2 text-sm text-emerald-600">
          <CheckCircle size={15} />
          Saved.
        </p>
      )}

      <button type="submit" disabled={submitting} className="btn-primary mt-6">
        {submitting ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}

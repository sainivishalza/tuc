"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { X } from "lucide-react";
import { updateSupplier } from "@/lib/actions/suppliers";
import type { Supplier, SourcingCategory } from "@/lib/supabase/types";
import { Button, inputClass, labelClass } from "@/components/admin/ui";

/** Shared by both the admin and self-service edit forms conceptually
 * (each has its own copy, matching this file's per-file convention) —
 * this is what actually feeds supplier_categories, which the category-
 * match supplier-notification email and the "Push to Specific
 * Suppliers" match sort both read from. */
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
      <label className={labelClass}>Categories (used to match this supplier to buyer requirements)</label>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {categories.map((c) => (
          <label key={c.id} className="flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-gray-50">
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

const MAX_GALLERY_IMAGES = 6;

/** Lets the admin drop existing photos (client-side only — the removal
 * takes effect when the form saves, via the existing_gallery_urls hidden
 * field) and add new ones in the freed-up slots. Mirrors the same
 * component in SupplierProfileForm.tsx (supplier's own self-service edit) —
 * not shared between them since the two forms live in different style
 * systems (admin gray theme vs. the public "glass" theme). */
function GalleryManager({ images }: { images: string[] }) {
  const [kept, setKept] = useState<string[]>(images);
  const remainingSlots = Math.max(0, MAX_GALLERY_IMAGES - kept.length);

  return (
    <div>
      <label className={labelClass}>Photo Gallery (up to {MAX_GALLERY_IMAGES} photos)</label>
      <input type="hidden" name="existing_gallery_urls" value={JSON.stringify(kept)} />
      {kept.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {kept.map((url) => (
            <div key={url} className="group relative h-16 w-full">
              <Image src={url} alt="" fill sizes="96px" className="rounded-lg border border-gray-200 object-cover" />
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
            <input
              key={i}
              type="file"
              name={`gallery_${i}`}
              accept="image/png,image/jpeg,image/webp"
              className="text-[11px]"
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function SupplierEditForm({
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
  const [email, setEmail] = useState(supplier.email);
  const [phone, setPhone] = useState(supplier.phone ?? "");
  const [productCategories, setProductCategories] = useState(supplier.product_categories ?? "");
  const [businessAddress, setBusinessAddress] = useState(supplier.business_address ?? "");
  const [country, setCountry] = useState(supplier.country ?? "");
  const [bio, setBio] = useState(supplier.bio ?? "");
  const [rating, setRating] = useState<number | null>(supplier.rating);
  const [tier, setTier] = useState<Supplier["tier"]>(supplier.tier);
  const [notes, setNotes] = useState(supplier.notes ?? "");
  const [adminNotes, setAdminNotes] = useState(supplier.admin_notes ?? "");
  const [status, setStatus] = useState<Supplier["status"]>(supplier.status);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const formData = formRef.current ? new FormData(formRef.current) : undefined;
      await updateSupplier(
        supplier.id,
        {
          company_name: companyName,
          contact_name: contactName,
          email,
          phone,
          product_categories: productCategories,
          business_address: businessAddress,
          country,
          bio,
          rating,
          tier,
          category_ids: Array.from(categoryIds),
          notes,
          admin_notes: adminNotes,
          status,
        },
        formData
      );
      router.push("/admin/suppliers");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSubmitting(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Company Name *</label>
          <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Contact Name *</label>
          <input value={contactName} onChange={(e) => setContactName(e.target.value)} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Email *</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Phone / WhatsApp</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Product Categories</label>
          <input value={productCategories} onChange={(e) => setProductCategories(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Business Address</label>
          <input value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Country</label>
          <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="China" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Trust tier (shown as a badge publicly)</label>
          <select value={tier} onChange={(e) => setTier(e.target.value as Supplier["tier"])} className={inputClass}>
            <option value="standard">Standard</option>
            <option value="gold">Gold</option>
            <option value="premium">Premium</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Rating (1-5, after working with them)</label>
          <select
            value={rating ?? ""}
            onChange={(e) => setRating(e.target.value ? Number(e.target.value) : null)}
            className={inputClass}
          >
            <option value="">Not yet rated</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} star{n === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </div>
      </div>

      <CategoryCheckboxes categories={categories} selected={categoryIds} onChange={setCategoryIds} />

      <div>
        <label className={labelClass}>Bio (shown publicly on their directory profile)</label>
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className={`resize-none ${inputClass}`} />
      </div>

      <div>
        <label className={labelClass}>Notes (from supplier)</label>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={`resize-none ${inputClass}`} />
      </div>

      <div>
        <label className={labelClass}>Admin Notes (internal only, never shown publicly)</label>
        <textarea value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} rows={2} className={`resize-none ${inputClass}`} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelClass}>Replace business license</label>
          {supplier.business_license_url && (
            <a href={`/api/supplier-doc/${supplier.id}/license`} target="_blank" rel="noopener noreferrer" className="mb-1 block text-[11px] text-accent underline underline-offset-2">
              View current file
            </a>
          )}
          <input type="file" name="business_license" accept="image/png,image/jpeg,image/webp,application/pdf" className={`${inputClass} py-2 text-xs`} />
        </div>
        <div>
          <label className={labelClass}>Replace visiting card</label>
          {supplier.visiting_card_url && (
            <a href={`/api/supplier-doc/${supplier.id}/card`} target="_blank" rel="noopener noreferrer" className="mb-1 block text-[11px] text-accent underline underline-offset-2">
              View current file
            </a>
          )}
          <input type="file" name="visiting_card" accept="image/png,image/jpeg,image/webp" className={`${inputClass} py-2 text-xs`} />
        </div>
        <div>
          <label className={labelClass}>Replace company photo</label>
          {supplier.company_photo_url && (
            <a href={supplier.company_photo_url} target="_blank" rel="noopener noreferrer" className="mb-1 block text-[11px] text-accent underline underline-offset-2">
              View current file
            </a>
          )}
          <input type="file" name="company_photo" accept="image/png,image/jpeg,image/webp" className={`${inputClass} py-2 text-xs`} />
        </div>
      </div>

      <GalleryManager images={supplier.gallery_urls} />

      <div>
        <label className={labelClass}>Status</label>
        <select value={status} onChange={(e) => setStatus(e.target.value as Supplier["status"])} className={inputClass}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <Button type="submit" disabled={submitting} className="mt-2 w-fit">
        {submitting ? "Saving..." : "Save changes"}
      </Button>
    </form>
  );
}

import { notFound } from "next/navigation";
import { breadcrumbs } from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Building2, PackageX, CheckCircle2 } from "lucide-react";
import { getDictionary, type Locale } from "@/lib/i18n";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import WhatsAppInquireButton from "@/components/WhatsAppInquireButton";
import StockStatusBadge from "@/components/StockStatusBadge";
import SaveProductButton from "@/components/SaveProductButton";
import PriceTag from "@/components/PriceTag";
import CurrencySelector from "@/components/CurrencySelector";
import { getPublicProductById, getPublicProducts } from "@/lib/actions/supplierProducts";
import { priceRange, similarProducts } from "@/lib/priceRange";
import { altFor, inLanguage } from "@/lib/productText";
import { getProductQuestions } from "@/lib/actions/productQuestions";
import ProductQuestions from "@/components/ProductQuestions";
import PrintButton from "@/components/PrintButton";
import { flagOn } from "@/lib/flagStore";
import AlertBox from "@/components/AlertBox";
import { localeAlternates } from "@/lib/hreflang";
import { jsonLdHtml } from "@/lib/jsonLd";
import { schemaAvailability } from "@/lib/catalogFeed";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  const dict = await getDictionary(locale);
  const original = await getPublicProductById(id);
  const product = original && inLanguage(original, locale);
  return {
    title: product ? `${product.title} — The Unique Choice` : `${dict.products.catalog.title} — The Unique Choice`,
    description: product?.description?.slice(0, 160),
    alternates: localeAlternates(locale, `/products/${id}`),
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; id: string }>;
}) {
  const { locale, id } = await params;
  const [alertsOn, dict, original, questions] = await Promise.all([flagOn("alerts"), getDictionary(locale), getPublicProductById(id), getProductQuestions(id)]);
  const t = dict.products.detail;
  if (!original) notFound();
  const product = inLanguage(original, locale);
  const all = await getPublicProducts();
  const range = priceRange(product, all);
  const similar = similarProducts(product, all).map((p) => inLanguage(p, locale));

  const jsonLd = product
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.title,
        sku: product.id,
        url: `https://theuniquechoice.com/${locale}/products/${product.id}`,
        description: product.description || undefined,
        image: product.image_urls.length > 0 ? product.image_urls : undefined,
        category: product.category_name || undefined,
        brand: {
          "@type": "Brand",
          name: product.supplier_company_name,
        },
        offers:
          product.price_tiers.length > 0
            ? {
                "@type": "AggregateOffer",
                priceCurrency: "USD",
                lowPrice: Math.min(...product.price_tiers.map((tier) => tier.price)),
                highPrice: Math.max(...product.price_tiers.map((tier) => tier.price)),
                offerCount: product.price_tiers.length,
                availability: schemaAvailability(product.stock_status),
              }
            : undefined,
      }
    : null;

  return (
    <>
      {product && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(breadcrumbs(locale, [["Home", ""], ["Products", "/products"], [product.title, `/products/${id}`]])) }} />}
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      )}
      <Header dict={dict} locale={locale} />
      <main id="main">
        <section className="relative px-4 pt-28 pb-20 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Link href={`/${locale}/products`} className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground">
              <ArrowLeft size={14} />
              {t.backLabel}
            </Link>

            {!product ? (
              <div className="glass-strong rounded-2xl px-6 py-16 text-center text-sm text-muted">{t.notFound}</div>
            ) : (
              <div className="glass-strong rounded-2xl p-6 sm:p-8">
                {product.image_urls.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {product.image_urls.map((url, i) => (
                      <div
                        key={url}
                        className={`relative w-full overflow-hidden rounded-xl ${i === 0 ? "col-span-2 h-56 sm:col-span-2" : "h-28"}`}
                      >
                        <Image
                          src={url}
                          alt={altFor(product, url)}
                          fill
                          sizes={i === 0 ? "(max-width: 768px) 100vw, 672px" : "(max-width: 640px) 50vw, 220px"}
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex h-48 items-center justify-center rounded-xl bg-surface-2 text-muted">
                    <PackageX size={32} />
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                  {product.category_name && (
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-500">{product.category_name}</span>
                  )}
                  <StockStatusBadge
                    status={product.stock_status}
                    labels={{
                      in_stock: dict.products.catalog.stockInStock,
                      made_to_order: dict.products.catalog.stockMadeToOrder,
                      out_of_stock: dict.products.catalog.stockOutOfStock,
                    }}
                  />
                  <Link
                    href={`/${locale}/suppliers/${product.supplier_id}`}
                    className="flex items-center gap-1 text-muted hover:text-foreground"
                  >
                    <Building2 size={12} />
                    {product.supplier_company_name}
                  </Link>
                </div>

                <div className="mt-3 flex items-start justify-between gap-3">
                  <h1 className="font-display text-2xl font-bold sm:text-3xl">{product.title}</h1>
                  <SaveProductButton
                    productId={product.id}
                    saveLabel={t.saveLabel}
                    savedLabel={t.savedLabel}
                    variant="button"
                  />
                </div>
                {product.description && (
                  <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted">{product.description}</p>
                )}

                {product.price_tiers.length > 0 && (
                  <div className="mt-6 border-t border-border pt-6">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t.priceLabel}</p>
                      <CurrencySelector />
                    </div>
                    <div className="overflow-hidden rounded-xl border border-border">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-surface-2 text-start text-xs font-semibold uppercase tracking-wide text-muted">
                            <th className="px-4 py-2">{t.quantityColumn}</th>
                            <th className="px-4 py-2">{t.priceColumn}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {product.price_tiers.map((tier, i) => (
                            <tr key={i} className="border-t border-border">
                              <td className="px-4 py-2"><span dir="ltr">≥ {tier.min_qty}</span></td>
                              <td className="px-4 py-2 font-medium">
                                <PriceTag amountUsd={tier.price} suffix={product.price_unit ? `/ ${product.price_unit}` : undefined} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {range && <p className="mt-3 text-sm text-muted">{dict.extra.typicalPrice.replace("{low}", `$${range.low}`).replace("{high}", `$${range.high}`).replace("{n}", String(range.count))}</p>}

                {alertsOn && product.price_tiers.length > 0 && <AlertBox t={dict.extra} title={dict.extra.alertPrice} request={{ locale, productId: product.id }} />}

                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-6 sm:grid-cols-3">
                  {product.moq && <Info label={t.moqLabel} value={product.moq} />}
                  {product.lead_time && <Info label={t.leadTimeLabel} value={product.lead_time} />}
                  {product.unit && <Info label={t.unitLabel} value={product.unit} />}
                  {product.port_of_shipment && <Info label={t.portLabel} value={product.port_of_shipment} />}
                </div>

                {(product.customizable || product.sample_available) && (
                  <div className="mt-6 flex flex-col gap-2 border-t border-border pt-6 text-sm">
                    {product.customizable && (
                      <p className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-accent" />
                        <span>
                          <span className="font-medium">{t.customizableLabel}</span>
                          {product.customization_notes ? ` — ${product.customization_notes}` : ""}
                        </span>
                      </p>
                    )}
                    {product.sample_available && (
                      <p className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-accent" />
                        <span>
                          <span className="font-medium">{t.sampleAvailableLabel}</span>
                          {product.sample_price ? ` — $${product.sample_price}` : ""}
                        </span>
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-6"><PrintButton label={dict.extra.savePdf} /></div>

                <div className="no-print mt-8 border-t border-border pt-6 text-center">
                  <WhatsAppInquireButton
                    message={`Hi! I'm interested in "${product.title}" from ${product.supplier_company_name}.`}
                    label={t.inquireCta}
                    entityType="product"
                    entityId={product.id}
                    supplierId={product.supplier_id}
                    supplierCompanyName={product.supplier_company_name}
                    productTitle={product.title}
                  />
                </div>
              </div>
            )}
            <ProductQuestions productId={product.id} questions={questions} t={dict.extra} />
            {similar.length > 0 && (
              <section className="no-print mt-10">
                <h2 className="font-display text-xl font-semibold">{dict.extra.similar}</h2>
                <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {similar.map((p) => (
                    <li key={p.id}>
                      <Link href={`/${locale}/products/${p.id}`} className="block">
                        {p.image_urls[0] ? <span className="relative block h-28 w-full overflow-hidden rounded-xl"><Image src={p.image_urls[0]} alt="" fill sizes="(max-width: 640px) 50vw, 180px" className="object-cover" /></span> : <span className="flex h-28 items-center justify-center rounded-xl bg-surface-2 text-muted"><PackageX size={24} /></span>}
                        <span className="mt-2 line-clamp-2 block text-sm font-medium">{p.title}</span>
                        {p.price_tiers.length > 0 && <span className="text-sm text-accent-ink"><PriceTag amountUsd={Math.min(...p.price_tiers.map((x) => x.price))} prefix={dict.products.catalog.fromLabel} /></span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </section>
      </main>
      <Footer dict={dict} locale={locale} />
      <WhatsAppFloat message={dict.contact.whatsappMessage} />
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

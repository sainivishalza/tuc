import { breadcrumbs, pageDescription, pageTitle } from "@/lib/seo";
import type { Metadata } from "next";
import { jsonLdHtml } from "@/lib/jsonLd";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Clock, User } from "lucide-react";
import { getDictionary, type Locale } from "@/lib/i18n";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import QuoteSection from "@/components/QuoteSection";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import ContactCTA from "@/components/ContactCTA";
import { getPublishedPost, getAllPublishedSlugs } from "@/lib/actions/blogPosts";
import VideoBlock from "@/components/VideoBlock";
import { relatedFor } from "@/lib/relatedStore";
import { day, wasUpdated } from "@/lib/seoDates";
import { localeAlternates } from "@/lib/hreflang";

export async function generateStaticParams() {
  const slugs = await getAllPublishedSlugs();
  return slugs.map(({ locale, slug }) => ({ locale, slug }));
}

// Fallback safety net — admin publish/edit actions trigger on-demand
// revalidation immediately, this just guards against a missed call.
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const post = await getPublishedPost(locale, slug);
  if (!post) return {};
  return {
    title: pageTitle(post.title),
    description: pageDescription(post.excerpt),
    alternates: localeAlternates(locale, `/blog/${slug}`, post.locale),
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: "article",
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}) {
  const { locale, slug } = await params;
  const dict = await getDictionary(locale);
  const post = await getPublishedPost(locale, slug);

  if (!post) notFound();

  const related = await relatedFor(locale, post);
  const updated = wasUpdated(post.published_at, post.updated_at);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.published_at,
    ...(updated ? { dateModified: day(post.updated_at) } : {}),
    author: {
      "@type": "Person",
      name: post.author_name,
      jobTitle: post.author_title,
    },
    publisher: {
      "@type": "Organization",
      name: "The Unique Choice",
    },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: [".article-tldr", "h1"],
    },
  };

  const faqJsonLd =
    post.faq.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: post.faq.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.a,
            },
          })),
        }
      : null;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(breadcrumbs(locale, [["Home", ""], ["Blog", "/blog"], [post.title, `/blog/${slug}`]])) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(faqJsonLd) }}
        />
      )}
      <Header dict={dict} locale={locale} />
      <main id="main">
        <section className="relative px-4 pt-28 pb-10 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Link
              href={`/${locale}/blog`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-foreground"
            >
              <ArrowLeft size={14} />
              {dict.blog.title}
            </Link>

            <h1 className="mt-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {post.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted">
              <time>{post.published_at}</time>
              {updated && <span>{dict.seo.updatedOn} <time dateTime={post.updated_at}>{day(post.updated_at)}</time></span>}
              {post.read_time && (
                <span className="flex items-center gap-1">
                  <Clock size={14} />
                  {post.read_time}
                </span>
              )}
              <span className="flex items-center gap-1">
                <User size={14} />
                {post.author_name}
              </span>
            </div>
          </div>
        </section>

        <section className="px-4 pb-6 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <div className="glass-strong rounded-2xl border-s-4 border-accent p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-accent-ink">
                TL;DR
              </p>
              <p className="article-tldr mt-2 text-sm leading-relaxed sm:text-base">
                {post.summary}
              </p>
            </div>
          </div>
        </section>

        <section className="px-4 py-6 sm:px-6">
          <article className="mx-auto max-w-3xl">
            {post.body.map((block, i) => {
              if (block.type === "heading") {
                return (
                  <h2
                    key={i}
                    className="mt-8 font-display text-xl font-semibold sm:text-2xl"
                  >
                    {block.text}
                  </h2>
                );
              }
              if (block.type === "list") {
                return (
                  <ul key={i} className="mt-4 flex flex-col gap-2 ps-1">
                    {block.items?.map((item) => (
                      <li
                        key={item}
                        className="flex gap-2 text-sm leading-relaxed text-muted sm:text-base"
                      >
                        <span className="text-accent-ink">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                );
              }
              if (block.type === "related") {
                return (
                  <div
                    key={i}
                    className="glass-strong mt-6 rounded-2xl p-5"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-accent-ink">
                      {block.heading}
                    </p>
                    <ul className="mt-3 flex flex-col gap-2">
                      {block.items.map((item) => (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            className="text-sm font-medium text-foreground underline decoration-accent/40 underline-offset-4 transition hover:text-accent"
                          >
                            {item.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              }
              if (block.type === "image") {
                return (
                  <figure key={i} className="mt-6">
                    <img
                      src={block.url}
                      alt={block.alt}
                      className="w-full rounded-2xl border border-border"
                    />
                    {block.caption && (
                      <figcaption className="mt-2 text-center text-xs text-muted">
                        {block.caption}
                      </figcaption>
                    )}
                  </figure>
                );
              }
              return (
                <p
                  key={i}
                  className="mt-4 text-sm leading-relaxed text-muted sm:text-base"
                >
                  {block.text}
                </p>
              );
            })}
          </article>
        </section>

        <VideoBlock url={post.video_url} name={post.title} description={post.excerpt} date={post.published_at ?? post.created_at} />

        {post.faq.length > 0 && (
          <section className="px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-3xl">
              <h2 className="font-display text-xl font-semibold sm:text-2xl">
                FAQ
              </h2>
              <div className="mt-4 flex flex-col gap-4">
                {post.faq.map((item) => (
                  <div key={item.q}>
                    <p className="font-display text-sm font-semibold sm:text-base">
                      {item.q}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted sm:text-base">
                      {item.a}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="px-4 py-10 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <div className="glass-strong flex items-start gap-4 rounded-2xl p-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                <User size={20} />
              </div>
              <div>
                <p className="font-display text-sm font-semibold sm:text-base">
                  {post.author_name}
                </p>
                <p className="text-xs font-medium text-accent-ink sm:text-sm">
                  {post.author_title}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-muted sm:text-sm">
                  {post.author_bio}
                </p>
              </div>
            </div>
          </div>
        </section>

        {related.length > 0 && (
          <nav aria-label={dict.seo.relatedPages} className="px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-3xl">
              <h2 className="font-display text-xl font-semibold sm:text-2xl">{dict.seo.relatedPages}</h2>
              <ul className="mt-3 flex flex-col gap-1">
                {related.map((item) => (
                  <li key={item.href}><Link href={item.href} className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-accent/40 underline-offset-4">{item.title}</Link></li>
                ))}
              </ul>
            </div>
          </nav>
        )}

        <QuoteSection dict={dict} locale={locale} />
        <ContactCTA dict={dict} />
      </main>
      <Footer dict={dict} locale={locale} />
      <WhatsAppFloat message={dict.contact.whatsappMessage} />
    </>
  );
}

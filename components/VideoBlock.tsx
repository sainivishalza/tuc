import { jsonLdHtml } from "@/lib/jsonLd";
import { videoJsonLd, youtubeId } from "@/lib/youtube";

/** Shown only when a YouTube address has been saved for the page. */
export default function VideoBlock({ url, name, description, date }: { url?: string | null; name: string; description: string; date: string }) {
  const id = youtubeId(url);
  if (!id) return null;
  return (
    <section className="px-4 py-6 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(videoJsonLd(id, name, description, date)) }} />
      <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-border">
        <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={name} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" className="aspect-video w-full" />
      </div>
    </section>
  );
}

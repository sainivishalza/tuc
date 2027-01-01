/** The video's id from a YouTube address, or null for anything else. */
export function youtubeId(url: string | null | undefined): string | null {
  const found = String(url ?? "").trim().match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);
  return found ? found[1] : null;
}

export function videoJsonLd(id: string, name: string, description: string, uploadDate: string) {
  return { "@context": "https://schema.org", "@type": "VideoObject", name, description, uploadDate: uploadDate.slice(0, 10), thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, contentUrl: `https://www.youtube.com/watch?v=${id}` };
}

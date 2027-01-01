/** The lines added to the review request, only for the links the owner has set. */
export function reviewLinksLine(google: string, trustpilot: string): string {
  const lines = [google && `Google: ${google}`, trustpilot && `Trustpilot: ${trustpilot}`].filter(Boolean);
  return lines.length ? `If you have a minute, you can also review us here:\n${lines.join("\n")}` : "";
}

export function validReviewLink(link: string): boolean {
  return link === "" || /^https:\/\/[^\s"<>]{4,300}$/.test(link);
}

const SEARCH_ENGINE_HOSTS = ["google.", "bing.", "yahoo.", "duckduckgo.", "yandex.", "baidu.", "ecosia.org"];
const SOCIAL_HOSTS = [
  "facebook.com", "instagram.com", "twitter.com", "x.com", "linkedin.com",
  "pinterest.", "tiktok.com", "reddit.com", "whatsapp.com", "t.me", "telegram.org", "youtube.com",
];

const AI_HOSTS = ["chatgpt.com", "chat.openai.com", "perplexity.ai", "gemini.google.com", "claude.ai", "copilot.microsoft.com"];
/** ChatGPT and others mark their links with utm_source. */
const AI_MARKS = ["chatgpt", "openai", "perplexity", "gemini", "claude", "copilot"];
const AI = "AI assistant";

/** Classifies a session's traffic source from its captured referrer/UTM params. */
export function classifySource(referrer: string | null, utmSource: string | null): string {
  if (utmSource) return AI_MARKS.some((m) => utmSource.toLowerCase().includes(m)) ? AI : `Campaign: ${utmSource}`;
  if (!referrer) return "Direct";

  let host = "";
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "Direct";
  }

  // Before search: gemini.google.com would otherwise count as Google.
  if (AI_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return AI;
  if (SEARCH_ENGINE_HOSTS.some((h) => host.includes(h))) return "Organic Search";
  if (SOCIAL_HOSTS.some((h) => host.includes(h))) return "Social";
  return `Referral: ${host.replace(/^www\./, "")}`;
}

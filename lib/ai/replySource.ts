/** Reading a saved request and drafting the answer. Server only, and deliberately not a server action. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { askAi } from "@/lib/ai/store";
import { PLAIN_REPLY, frameReply, replyMessages } from "@/lib/ai/replyDraft";

export type ReplyKind = "quote" | "sourcing";

export interface Source {
  name: string;
  email: string;
  subject: string;
  asked: string[];
}

/** The address and facts are always read here from the saved request, never taken from the browser. */
export async function source(kind: ReplyKind, id: string): Promise<Source | null> {
  const supabase = getSupabaseAdminClient();
  const line = (label: string, value: unknown) => (value ? [`${label}: ${String(value)}`] : []);
  if (kind === "quote") {
    const { data } = await supabase.from("quote_requests").select("*").eq("id", id).maybeSingle();
    if (!data) return null;
    const items = (data.items ?? []) as { product?: string; quantity?: string; notes?: string }[];
    return {
      name: data.name,
      email: data.email,
      subject: "Your quote request",
      asked: [...line("Product", data.product), ...line("Quantity", data.quantity), ...line("Timeline", data.timeline), ...line("Message", data.message), ...items.map((i) => `Item: ${[i.product, i.quantity, i.notes].filter(Boolean).join(", ")}`)],
    };
  }
  const { data } = await supabase.from("sourcing_requests").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  return {
    name: data.customer_name,
    email: data.customer_email,
    subject: `Your sourcing request: ${data.title}`,
    asked: [...line("Title", data.title), ...line("Description", data.description), ...line("Quantity", data.quantity), ...line("Budget", data.budget_range), ...line("Timeline", data.timeline), ...line("Destination", data.destination_country)],
  };
}

export async function writeDraft(request: Source): Promise<{ to: string; name: string; subject: string; body: string; writtenBy: string }> {
  const answer = await askAi(replyMessages({ customer: request.name, asked: request.asked }));
  return { to: request.email, name: request.name, subject: request.subject, body: frameReply(request.name, answer?.text ?? PLAIN_REPLY), writtenBy: answer?.provider ?? "No AI service answered: this is the standard text." };
}

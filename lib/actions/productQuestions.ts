"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireStaffAction } from "@/lib/staff";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { checkRateLimit, recordFailedAttempt } from "@/lib/rateLimit";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";
import { validEmail } from "@/lib/ai/lead";
import { getPublicProductById } from "@/lib/actions/supplierProducts";
import { locales } from "@/lib/i18n";

export interface PublicQuestion {
  id: string;
  name: string;
  question: string;
  answer: string;
}

export interface AdminQuestion extends PublicQuestion {
  product_id: string;
  product: string;
  email: string;
  status: "new" | "published" | "refused";
  created_at: string;
}

/** Only what may be seen by anyone: never the email address. */
export async function getProductQuestions(productId: string): Promise<PublicQuestion[]> {
  const { data } = await getSupabaseAdminClient().from("product_questions").select("id, name, question, answer").eq("product_id", productId).eq("status", "published").order("created_at", { ascending: false }).limit(50);
  return (data ?? []) as PublicQuestion[];
}

export async function askQuestion(productId: string, input: { name: string; email: string; question: string }): Promise<{ ok: boolean }> {
  const name = String(input.name ?? "").trim().slice(0, 60);
  const question = String(input.question ?? "").trim().slice(0, 600);
  const email = String(input.email ?? "").trim().toLowerCase();
  if (!name || question.length < 5 || (email && !validEmail(email))) return { ok: false };
  const ip = (await headers()).get("x-forwarded-for")?.split(",").pop()?.trim() ?? "unknown";
  const key = `question:${ip}`;
  if (!(await checkRateLimit(key)).allowed) return { ok: false };
  await recordFailedAttempt(key, { maxAttempts: 5, windowMs: 60 * 60_000 });
  const product = await getPublicProductById(productId);
  if (!product) return { ok: false };
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("product_questions").insert({ product_id: productId, name, email, question });
  if (error) return { ok: false };
  await supabase.from("tasks").insert({ title: `Question about ${product.title}`.slice(0, 200), person: name, link: "/admin/questions", source: "question", due_on: new Date().toISOString().slice(0, 10) });
  return { ok: true };
}

export async function getQuestions(): Promise<AdminQuestion[]> {
  await requireStaffAction();
  const supabase = getSupabaseAdminClient();
  const [{ data }, { data: products }] = await Promise.all([supabase.from("product_questions").select("*").order("created_at", { ascending: false }).limit(200), supabase.from("supplier_products").select("id, title")]);
  const titles = new Map((products ?? []).map((p) => [p.id, String(p.title)]));
  return ((data ?? []) as Omit<AdminQuestion, "product">[]).map((q) => ({ ...q, product: titles.get(q.product_id) ?? "" }));
}

/** Publishing with an email address also sends the answer to the person who asked, when the box is ticked. */
export async function answerQuestion(id: string, input: { question: string; answer: string; status: "published" | "refused"; emailIt: boolean }): Promise<{ message: string }> {
  await requireStaffAction();
  const status = input.status === "published" ? "published" : "refused";
  const answer = input.answer.trim().slice(0, 2000);
  if (status === "published" && !answer) return { message: "Write an answer first." };
  const supabase = getSupabaseAdminClient();
  const { data } = await supabase.from("product_questions").update({ question: input.question.trim().slice(0, 600), answer, status }).eq("id", id).select("product_id, name, email, question").maybeSingle();
  if (!data) return { message: "This question was not found." };
  for (const locale of locales) revalidatePath(`/${locale}/products/${data.product_id}`);
  revalidatePath("/admin/questions");
  if (status === "refused") return { message: "Refused. It is not shown." };
  if (!input.emailIt || !data.email) return { message: "Published." };
  const text = `Hello ${data.name},\n\nYou asked: ${data.question}\n\n${answer}\n\nhttps://theuniquechoice.com/en/products/${data.product_id}\n\nThe Unique Choice`;
  const sent = await sendEmail({ to: data.email, subject: "The answer to your question", html: replyHtml(text), text });
  return { message: sent.ok ? "Published and emailed." : `Published, but the email did not go out: ${sent.message}` };
}

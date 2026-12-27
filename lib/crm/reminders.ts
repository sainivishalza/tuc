/** One reminder to people who started the quote form, asked to be reminded and did not send it. */
import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { flagOn } from "@/lib/flagStore";
import { sendEmail } from "@/lib/email";
import { replyHtml } from "@/lib/ai/replyDraft";

const DAY = 86_400_000;
const TEXT = {
  en: ["Your quote request is not sent yet", "You started a quote request on The Unique Choice and asked us to remind you. You can finish it here:", "This is the only reminder. If you no longer need it, do nothing."],
  zh: ["您的询价尚未提交", "您在 The Unique Choice 开始填写询价，并请我们提醒您。您可以在此继续：", "这是唯一一次提醒。如不再需要，无需任何操作。"],
  ru: ["Ваш запрос ещё не отправлен", "Вы начали заполнять запрос на The Unique Choice и попросили напомнить. Продолжить можно здесь:", "Это единственное напоминание. Если запрос больше не нужен, ничего не делайте."],
  hi: ["आपका कोटेशन अनुरोध अभी भेजा नहीं गया", "आपने The Unique Choice पर कोटेशन का अनुरोध शुरू किया था और याद दिलाने को कहा था। यहां पूरा करें:", "यह एकमात्र याद दिलाने वाला ईमेल है। अब जरूरत न हो तो कुछ न करें।"],
  ar: ["لم يُرسل طلب عرض السعر بعد", "بدأت طلب عرض سعر في The Unique Choice وطلبت منا تذكيرك. يمكنك إكماله هنا:", "هذا هو التذكير الوحيد. إن لم تعد بحاجة إليه فلا تفعل شيئاً."],
};

export async function sendFormReminders(): Promise<number> {
  const supabase = getSupabaseAdminClient();
  await supabase.from("quote_drafts").delete().lt("created_at", new Date(Date.now() - 30 * DAY).toISOString());
  if (!(await flagOn("formReminder"))) return 0;
  const { data } = await supabase.from("quote_drafts").select("*").is("reminded_at", null).lt("created_at", new Date(Date.now() - DAY).toISOString()).limit(200);
  let sent = 0;
  for (const draft of data ?? []) {
    const { data: done } = await supabase.from("quote_requests").select("id").ilike("email", String(draft.email).replace(/[\\%_]/g, "\\$&")).gte("created_at", draft.created_at).limit(1);
    if (done?.length) {
      await supabase.from("quote_drafts").delete().eq("email", draft.email);
      continue;
    }
    const [subject, start, end] = TEXT[draft.locale as keyof typeof TEXT] ?? TEXT.en;
    const text = `${start}\nhttps://theuniquechoice.com/${draft.locale}/#consultation\n\n${end}`;
    // Marked first: if the site stops here, the person gets no reminder rather than two.
    await supabase.from("quote_drafts").update({ reminded_at: new Date().toISOString() }).eq("email", draft.email);
    if ((await sendEmail({ to: draft.email, subject, html: replyHtml(text), text })).ok) sent++;
  }
  return sent;
}

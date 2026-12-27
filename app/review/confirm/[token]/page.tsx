import { redirect } from "next/navigation";
import { verifyClientToken } from "@/lib/clientLinks";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

export const dynamic = "force-dynamic";

export default async function ConfirmReviewPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ done?: string }> }) {
  const { token } = await params;
  const done = (await searchParams).done === "1";

  // A button, not the page itself, confirms: mail programs open links by themselves.
  async function confirm() {
    "use server";
    const id = verifyClientToken("reviewer", token);
    if (id) await getSupabaseAdminClient().from("supplier_reviews").update({ confirmed_at: new Date().toISOString() }).eq("id", id);
    redirect(`/review/confirm/${token}?done=1`);
  }

  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-12">
      <p className="eyebrow accent-text text-sm">The Unique Choice</p>
      {!verifyClientToken("reviewer", token) ? (
        <p className="mt-6 text-sm text-muted">This link is no longer valid.</p>
      ) : done ? (
        <p className="mt-6 text-sm">Thank you. Your address is confirmed.</p>
      ) : (
        <form action={confirm}>
          <p className="mt-6 text-sm text-muted">Press the button to confirm the review was written by you.</p>
          <button type="submit" className="btn-primary mt-4">Confirm my review</button>
        </form>
      )}
    </main>
  );
}

import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";
import { verifyClientToken } from "@/lib/clientLinks";
import AlertAnswer from "@/components/AlertAnswer";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AlertsPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const id = verifyClientToken("alert", token);
  const { data } = id ? await getSupabaseAdminClient().from("product_alerts").select("kind, query, confirmed_at").eq("id", id).maybeSingle() : { data: null };
  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-12">
      <p className="eyebrow accent-text text-sm">The Unique Choice</p>
      <h1 className="font-display mt-3 text-2xl font-semibold">Your product alert</h1>
      {data ? (
        <>
          <p className="mt-3 text-sm text-muted">{data.kind === "price" ? "We email you when the price of the product you follow goes down." : `We email you when a new product matches ${data.query ? `“${data.query}”` : "your search"}.`}</p>
          <AlertAnswer token={token} confirmed={!!data.confirmed_at} />
        </>
      ) : (
        <p className="mt-6 text-sm text-muted">This alert is stopped, or the link is no longer valid.</p>
      )}
    </main>
  );
}

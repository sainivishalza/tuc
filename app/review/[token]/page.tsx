import { openClientLink } from "@/lib/openClientLink";
import ReviewForm from "@/components/ReviewForm";

export const dynamic = "force-dynamic";

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const open = await openClientLink("review", token);
  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-12">
      <p className="eyebrow accent-text text-sm">The Unique Choice</p>
      {open ? (
        <>
          <h1 className="font-display mt-3 text-2xl font-semibold">How did we do?</h1>
          <p className="mt-2 text-sm text-muted">Your name and words may be shown on our website after we read them.</p>
          <ReviewForm token={token} />
        </>
      ) : (
        <p className="mt-6 text-sm text-muted">This link is no longer valid.</p>
      )}
    </main>
  );
}

import Link from "next/link";
import { requireSupplierEmail } from "@/lib/supplierAuth";
import { getMyAgreement } from "@/lib/actions/supplierTrust";
import SignAgreement from "@/components/supplierPortal/SignAgreement";
import PrintButton from "@/components/PrintButton";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function SupplierAgreementPage() {
  await requireSupplierEmail();
  const { text, signedAt, signedName } = await getMyAgreement();
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-12 sm:px-6">
      <Link href="/supplier-portal" className="no-print text-sm font-medium text-muted hover:text-foreground">← Supplier portal</Link>
      <h1 className="font-display mt-3 text-2xl font-semibold">Supplier agreement</h1>
      {!text ? <p className="mt-6 text-sm text-muted">There is no agreement to sign at the moment.</p> : (
        <>
          <div className="mt-4"><PrintButton label="Save as PDF" /></div>
          <div dir="auto" className="glass-strong mt-4 whitespace-pre-wrap rounded-2xl p-6 text-sm leading-relaxed">{text}</div>
          {signedAt ? <p className="mt-6 text-sm font-semibold">Signed by {signedName} on {new Date(signedAt).toISOString().slice(0, 10)}.</p> : <SignAgreement text={text} />}
        </>
      )}
    </main>
  );
}

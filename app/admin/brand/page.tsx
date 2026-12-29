import { requireAdminPage } from "@/lib/adminAuth";
import { getBrandNotes } from "@/lib/actions/work";
import AdminShell from "@/components/admin/AdminShell";
import BrandPanel from "@/components/admin/BrandPanel";
import { PageHeader, Card, EmptyState, LinkButton } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

const COLOURS = [
  ["Brand dark", "bg-brand-900"],
  ["Brand light", "bg-brand-100"],
  ["Navy", "bg-brand-navy"],
  ["Accent", "bg-accent"],
];

export default async function BrandPage() {
  await requireAdminPage();
  const { notes, problem } = await getBrandNotes();

  return (
    <AdminShell current="/admin/brand">
      <PageHeader title="Brand board" subtitle="Logo, colours and your notes on how things should look and sound." />
      <Card className="flex flex-wrap items-center gap-6">
        {["/branding/logo-full.png", "/branding/logo-icon.png"].map((src) => (
          // eslint-disable-next-line @next/next/no-img-element -- the two logo files as they are
          <a key={src} href={src} download><img src={src} alt="The Unique Choice logo" className="h-16 w-auto" /></a>
        ))}
        {COLOURS.map(([name, colour]) => (
          <div key={name} className="text-center text-xs text-gray-600"><div className={`mb-1 h-12 w-12 rounded-full ring-1 ring-gray-200 ${colour}`} />{name}</div>
        ))}
        <LinkButton href="/admin/theme" variant="secondary" size="sm">Change logo and colours</LinkButton>
      </Card>
      {problem ? <EmptyState>{problem}</EmptyState> : <BrandPanel notes={notes} />}
    </AdminShell>
  );
}

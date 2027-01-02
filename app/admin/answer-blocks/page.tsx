import { requireAdminPage } from "@/lib/adminAuth";
import { getAnswerBlocks } from "@/lib/actions/answerBlocks";
import { locales } from "@/lib/i18n";
import AdminShell from "@/components/admin/AdminShell";
import AnswerBlockPanel from "@/components/admin/AnswerBlockPanel";
import { PageHeader, EmptyState } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AnswerBlocksPage() {
  await requireAdminPage();
  const { rows, problem } = await getAnswerBlocks();

  return (
    <AdminShell current="/admin/answer-blocks">
      <PageHeader
        title="Answer blocks"
        subtitle="A question people search, answered in two sentences on its page, and the same text as FAQ markup for Google. Shipping, Products and the Guide already answer a starting set from the site's own texts. Google searches with few clicks are suggested here each week once Search Console is connected; they stay off until you write or check the answer and switch them on."
      />
      {problem ? <EmptyState>{problem}</EmptyState> : <AnswerBlockPanel rows={rows} languages={[...locales]} />}
    </AdminShell>
  );
}

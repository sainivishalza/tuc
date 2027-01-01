import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/adminAuth";
import {
  getSourcingRequestById,
  getAllCategories,
  getInterestedSuppliers,
  getApprovedSuppliersForPush,
} from "@/lib/actions/sourcingRequests";
import SourcingRequestEditForm from "@/components/admin/SourcingRequestEditForm";
import ReplyDraft from "@/components/admin/ReplyDraft";
import AdminShell from "@/components/admin/AdminShell";
import { BackLink, PageHeader, Card } from "@/components/admin/ui";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function EditSourcingRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const request = await getSourcingRequestById(id);
  if (!request) notFound();

  const [categories, interestedSuppliers, approvedSuppliers] = await Promise.all([
    getAllCategories(),
    getInterestedSuppliers(id),
    getApprovedSuppliersForPush(request.category_id),
  ]);

  return (
    <AdminShell current="/admin/sourcing-requests">
      <BackLink href="/admin/sourcing-requests">Sourcing Requests</BackLink>
      <PageHeader title={request.title} />

      {request.heard_from && <p className="text-sm text-gray-600">Heard about us: <span className="font-semibold text-gray-900">{request.heard_from}</span></p>}

      <Card className="max-w-3xl">
        <SourcingRequestEditForm
          request={request}
          categories={categories}
          interestedSuppliers={interestedSuppliers}
          approvedSuppliers={approvedSuppliers}
        />
      </Card>

      <Card className="max-w-3xl">
        <h3 className="font-admin-display mb-3 text-sm font-semibold text-gray-900">Reply to the customer</h3>
        <ReplyDraft kind="sourcing" id={request.id} />
      </Card>
    </AdminShell>
  );
}

import { getAllCategories } from "@/lib/actions/sourcingRequests";
import { apiList } from "@/lib/publicApi";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return apiList(request, async () => (await getAllCategories()).map((c) => ({ id: c.id, name: c.name })));
}

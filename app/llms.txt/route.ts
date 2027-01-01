import { llmsText } from "@/lib/llms";
import { getPublishedPosts } from "@/lib/actions/blogPosts";
import { getPublishedCategories } from "@/lib/actions/categoryPages";
import { getPublishedRoutes } from "@/lib/actions/shippingRoutes";
import { retailPagesList } from "@/lib/retailPages";

// Built from what is published now, so it does not go stale.
export const revalidate = 3600;

export async function GET() {
  const [posts, categories, routes] = await Promise.all([getPublishedPosts("en"), getPublishedCategories("en"), getPublishedRoutes("en")]);
  const retail = retailPagesList().filter((p) => !categories.some((c) => c.slug === p.slug));
  const body = llmsText([
    ["Pages", [
      { title: "Home", path: "/en", note: "Services, pricing, and how the sourcing process works" },
      { title: "About", path: "/en/about" },
      { title: "Contact", path: "/en/contact" },
      { title: "Products we source", path: "/en/sourcing" },
      { title: "Shipping", path: "/en/shipping" },
      { title: "Blog", path: "/en/blog" },
    ]],
    ["Sourcing", [...categories, ...retail].map((c) => ({ title: c.name, path: `/en/sourcing/${c.slug}`, note: c.tagline }))],
    ["Shipping", routes.map((r) => ({ title: `Shipping from China to ${r.destination_name}`, path: `/en/shipping/${r.slug}`, note: r.tagline }))],
    ["Guides", posts.map((p) => ({ title: p.title, path: `/en/blog/${p.slug}`, note: p.excerpt }))],
  ]);
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}

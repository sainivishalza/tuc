import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bug,
  CalendarDays,
  CircleHelp,
  FolderKanban,
  Rocket,
  Shapes,
  TrendingUp,
  Globe,
  MessageSquareText,
  Star,
  Newspaper,
  Trophy,
  LayoutGrid,
  BookOpen,
  Truck,
  Building2,
  Palette,
  Mail,
  Ship,
  ShieldCheck,
  Users,
  Send,
  Handshake,
  Package,
  MessageCircle,
  Sparkles,
  SearchCheck, ShieldAlert,
  Inbox as InboxIcon,
  Signpost,
  Activity,
  Kanban,
  UserCog,
  KeyRound,
  Bot,
  Search,
  CalendarClock,
  FileSignature,
  History,
  MessageCircleQuestion,
  ListTodo,
  MessageSquareQuote,
  ToggleRight,
  Megaphone,
  Wallet,
} from "lucide-react";

export interface AdminFeature {
  title: string;
  description: string;
  href: string;
  status: "live" | "planned";
  icon: LucideIcon;
}

/** The side menu, in order. A page that is in no group shows under Settings. */
const GROUPS: [string, string[]][] = [
  ["Today", ["team", "projects", "launch", "quality"]],
  ["Sales", ["tasks", "inbox", "deals", "quote-requests", "clients", "inquiries", "templates"]],
  ["Orders", ["shipments", "carriers"]],
  ["Suppliers", ["suppliers", "products", "sourcing-requests", "questions", "reviews", "agreement"]],
  ["Marketing", ["agent", "social", "posts", "finder", "email", "newsletter", "calendar", "brand"]],
  ["Website", ["blog", "case-studies", "testimonials", "categories", "shipping-routes", "glossary", "faq", "answer-blocks"]],
  ["Reports", ["report", "finance", "analytics", "searches"]],
  ["Settings", ["switches", "ai", "seo", "theme", "staff", "security", "redirects", "system", "changes"]],
];

export function menuGroups(): { title: string; items: AdminFeature[] }[] {
  const pages = adminFeatures.filter((f) => f.status === "live" && f.href.startsWith("/admin/"));
  const placed = new Set(GROUPS.flatMap(([, names]) => names.map((n) => `/admin/${n}`)));
  return GROUPS.map(([title, names]) => ({
    title,
    items: [...names.flatMap((n) => pages.filter((f) => f.href === `/admin/${n}`)), ...(title === "Settings" ? pages.filter((f) => !placed.has(f.href)) : [])],
  }));
}

/**
 * Registry of admin-panel links. Add an entry here whenever a new
 * feature needs a place in /admin — this file is the single source
 * the panel reads from.
 */
export const adminFeatures: AdminFeature[] = [
  {
    title: "Projects",
    description: "What you are working towards, with milestones.",
    href: "/admin/projects",
    status: "live",
    icon: FolderKanban,
  },
  {
    title: "Launch package",
    description: "One request, a draft from every role for you to approve.",
    href: "/admin/launch",
    status: "live",
    icon: Rocket,
  },
  {
    title: "Bugs and testing",
    description: "Faults written down, and what to test after a change.",
    href: "/admin/quality",
    status: "live",
    icon: Bug,
  },
  {
    title: "Content calendar",
    description: "Posts, emails and milestones month by month.",
    href: "/admin/calendar",
    status: "live",
    icon: CalendarDays,
  },
  {
    title: "Brand board",
    description: "Logo, colours and notes on the look and voice.",
    href: "/admin/brand",
    status: "live",
    icon: Shapes,
  },
  {
    title: "Home page questions",
    description: "Your own questions and answers on the home page.",
    href: "/admin/faq",
    status: "live",
    icon: CircleHelp,
  },
  {
    title: "Answer blocks",
    description: "Questions people search, answered in two sentences on their page.",
    href: "/admin/answer-blocks",
    status: "live",
    icon: CircleHelp,
  },
  {
    title: "Sales report",
    description: "Sales funnel and this week against last week.",
    href: "/admin/report",
    status: "live",
    icon: TrendingUp,
  },
  {
    title: "AI team",
    description: "What each helper has waiting for your approval today.",
    href: "/admin/team",
    status: "live",
    icon: Bot,
  },
  {
    title: "Money in and out",
    description: "Your income and expenses by month, with records worth a second look.",
    href: "/admin/finance",
    status: "live",
    icon: Wallet,
  },
  {
    title: "Tasks",
    description: "Who to contact today, and what each person has to do.",
    href: "/admin/tasks",
    status: "live",
    icon: ListTodo,
  },
  {
    title: "Saved replies",
    description: "Texts you use often, ready to pick when you answer a customer.",
    href: "/admin/templates",
    status: "live",
    icon: MessageSquareQuote,
  },
  {
    title: "Product questions",
    description: "Answer what visitors ask on product pages.",
    href: "/admin/questions",
    status: "live",
    icon: MessageCircleQuestion,
  },
  {
    title: "Social posts",
    description: "Plan, read and approve posts for Facebook, Instagram, YouTube, Pinterest, TikTok and LinkedIn.",
    href: "/admin/posts",
    status: "live",
    icon: CalendarClock,
  },
  {
    title: "Supplier agreement",
    description: "The text suppliers sign online, and who has signed.",
    href: "/admin/agreement",
    status: "live",
    icon: FileSignature,
  },
  {
    title: "Changes",
    description: "Who changed what in the admin.",
    href: "/admin/changes",
    status: "live",
    icon: History,
  },
  {
    title: "Switches",
    description: "Turn on the features that write to customers or post outside. All start off.",
    href: "/admin/switches",
    status: "live",
    icon: ToggleRight,
  },
  {
    title: "Searches",
    description: "What visitors search for, and what they did not find.",
    href: "/admin/searches",
    status: "live",
    icon: SearchCheck,
  },
  {
    title: "Inbox",
    description: "Email, Facebook, Instagram and WhatsApp messages in one place, with AI drafts.",
    href: "/admin/inbox",
    status: "live",
    icon: InboxIcon,
  },
  {
    title: "Redirects",
    description: "Send old or broken addresses to pages that exist.",
    href: "/admin/redirects",
    status: "live",
    icon: Signpost,
  },
  {
    title: "System",
    description: "Backup download, scheduled jobs, connections and recent errors.",
    href: "/admin/system",
    status: "live",
    icon: Activity,
  },
  {
    title: "Security reports",
    description: "What a stricter security rule would block on the public pages.",
    href: "/admin/security-reports",
    status: "live",
    icon: ShieldAlert,
  },
  {
    title: "Deals board",
    description: "Quote requests by stage, the most ready buyers first.",
    href: "/admin/deals",
    status: "live",
    icon: Kanban,
  },
  {
    title: "Staff",
    description: "Sign-ins for your team, limited to deals and the inbox.",
    href: "/admin/staff",
    status: "live",
    icon: UserCog,
  },
  {
    title: "Login security",
    description: "Turn on a second step, a code from your phone, for signing in to the admin panel.",
    href: "/admin/security",
    status: "live",
    icon: KeyRound,
  },
  {
    title: "Social agent",
    description: "Keys and switches for each social platform, daily drafts, WhatsApp approval, comment replies and how posts did.",
    href: "/admin/social",
    status: "live",
    icon: Megaphone,
  },
  {
    title: "AI agent",
    description: "Drafts replies to new requests and finds companies on its own, then waits for your approval.",
    href: "/admin/agent",
    status: "live",
    icon: Bot,
  },
  {
    title: "Company finder",
    description: "Find suppliers and possible clients on the web and add the ones you choose to the email prospects.",
    href: "/admin/finder",
    status: "live",
    icon: Search,
  },
  {
    title: "AI providers",
    description: "Free and paid AI services the site uses, tried in order with a Test button for each.",
    href: "/admin/ai",
    status: "live",
    icon: Sparkles,
  },
  {
    title: "Site analytics",
    description:
      "Real pageviews and CTA clicks from all visitors, stored in the database — a genuine cross-visitor view, not just this browser.",
    href: "/admin/analytics",
    status: "live",
    icon: BarChart3,
  },
  {
    title: "Languages",
    description:
      "5 locales live: English, Chinese, Russian, Hindi, Arabic — each on its own URL (/en, /zh, /ru, /hi, /ar). Edit lib/dictionaries/*.json to update copy.",
    href: "/en",
    status: "live",
    icon: Globe,
  },
  {
    title: "Quote requests",
    description:
      "Real submissions from the Quote Wizard, stored in the database. Update status as you follow up with each lead.",
    href: "/admin/quote-requests",
    status: "live",
    icon: MessageSquareText,
  },
  {
    title: "Testimonials",
    description:
      "Real client reviews, stored in the database. Add new ones and moderate status — only approved testimonials show on the public site.",
    href: "/admin/testimonials",
    status: "live",
    icon: Star,
  },
  {
    title: "Blog posts",
    description:
      "Real blog articles, stored in the database — create, edit, and publish per locale without a code deploy.",
    href: "/admin/blog",
    status: "live",
    icon: Newspaper,
  },
  {
    title: "Case studies",
    description:
      "Real client project write-ups — challenge, solution, and verified outcome numbers — stored in the database. Create, edit, and publish per locale without a code deploy.",
    href: "/admin/case-studies",
    status: "live",
    icon: Trophy,
  },
  {
    title: "Clients",
    description:
      "Every person who's submitted a quote request, grouped by email — quote history, total won value, and internal notes in one place.",
    href: "/admin/clients",
    status: "live",
    icon: Users,
  },
  {
    title: "Suppliers",
    description:
      "Supplier registrations with submitted business license, visiting card, and company photo — review and approve to list them on the public Verified Suppliers page.",
    href: "/admin/suppliers",
    status: "live",
    icon: ShieldCheck,
  },
  {
    title: "Sourcing requests",
    description:
      "Customer-posted requirements for products or services — approve to publish on the public board and notify matching suppliers. Suppliers connect with the customer directly.",
    href: "/admin/sourcing-requests",
    status: "live",
    icon: Handshake,
  },
  {
    title: "Products",
    description:
      "Individual product listings from every approved supplier — title, photos, quantity-break pricing, MOQ, and more. A new one waits for your approval; edit or deactivate any listing here.",
    href: "/admin/products",
    status: "live",
    icon: Package,
  },
  {
    title: "Supplier reviews",
    description:
      "Real customer reviews of individual suppliers (separate from site-wide Testimonials) — approve to show the rating and comment on that supplier's public profile.",
    href: "/admin/reviews",
    status: "live",
    icon: Star,
  },
  {
    title: "Inquiries",
    description:
      "Every \"Contact\" / \"Inquire\" click on a product or supplier page, stored in the database — see which products and suppliers are actually getting interest from visitors.",
    href: "/admin/inquiries",
    status: "live",
    icon: MessageCircle,
  },
  {
    title: "Shipping routes",
    description:
      "Templated \"Shipping from China to [Country]\" landing pages with transit times and customs notes, stored in the database — create, edit, and publish per locale without a code deploy.",
    href: "/admin/shipping-routes",
    status: "live",
    icon: Ship,
  },
  {
    title: "Category pages",
    description:
      "Templated \"Sourcing [Category] from China\" landing pages targeting category-specific search intent, stored in the database — create, edit, and publish per locale without a code deploy.",
    href: "/admin/categories",
    status: "live",
    icon: LayoutGrid,
  },
  {
    title: "Glossary",
    description:
      "Sourcing & shipping term definitions (MOQ, FOB, Incoterms, etc.), stored in the database — a citable reference page with DefinedTermSet schema, built for backlinks and AI/answer-engine citations.",
    href: "/admin/glossary",
    status: "live",
    icon: BookOpen,
  },
  {
    title: "Order tracking",
    description:
      "Give each customer their own tracking number and status — they look it up on /track without ever seeing whose parcel is whose. Upload a packing list as Excel and a matching PDF is generated automatically for download in either format.",
    href: "/admin/shipments",
    status: "live",
    icon: Truck,
  },
  {
    title: "Carriers",
    description:
      "The logistics companies you ship through (ddu56, DHL, or anyone else) — each shipment picks one from this list. Add a new carrier here whenever you start working with a different company.",
    href: "/admin/carriers",
    status: "live",
    icon: Building2,
  },
  {
    title: "Email sender",
    description:
      "Send templated campaigns to clients, suppliers, and newsletter subscribers — with sending-rate limits and an automatic pause if too many sends start failing, so a bad batch can't damage your domain's inbox reputation.",
    href: "/admin/email",
    status: "live",
    icon: Send,
  },
  {
    title: "Newsletter and guide",
    description:
      "Emails captured from the footer newsletter signup and the downloadable sourcing guide.",
    href: "/admin/newsletter",
    status: "live",
    icon: Mail,
  },
  {
    title: "Search and SEO",
    description: "Bing verification, company profile links, facts shown on sourcing pages, and the Search Console list.",
    href: "/admin/seo",
    status: "live",
    icon: Search,
  },
  {
    title: "Theme",
    description:
      "Control the whole site's look from one screen — brand color, accent color, font, and text size. Changes apply everywhere (headings, buttons, nav) instantly, no code deploy.",
    href: "/admin/theme",
    status: "live",
    icon: Palette,
  },
];

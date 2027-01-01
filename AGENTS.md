<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## SEO rules
- Text that search and AI engines should read is rendered on the server: no `ssr: false` for page content.
- One H1 per page. A new public page gets its own title and description.
- Structured data only for what is visible on the page. No Review or AggregateRating.
- No invented facts, dates or numbers. An empty field shows nothing.
- Do not change a published URL without a redirect the owner has agreed to.
- Note SEO changes in `docs/SEO_CHANGELOG.md`.

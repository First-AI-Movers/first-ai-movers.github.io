# first-ai-movers.github.io

Company GitHub Pages bridge site for **First AI Movers**.

- Live: <https://first-ai-movers.github.io/>
- Purpose: a small, static, executive-grade bridge from the company GitHub
  organization [`First-AI-Movers`](https://github.com/First-AI-Movers) to
  public AI strategy, governance, implementation, and public-innovation work.

This is a bridge, not a product site. For depth, follow the links on the
live page or in [`llms.txt`](./llms.txt).

## Stack

- Static HTML and CSS
- No JavaScript
- No build system, no framework, no external dependencies
- System fonts only
- Dark executive theme

## Files

| File | Purpose |
|---|---|
| `index.html` | Single-page bridge with hero, About, Intelligence Surfaces, Open Work, Free Tools, Workstreams, Common Questions, Contact |
| `index.md` | Machine View Markdown sidecar of the bridge page with allow-listed metadata front matter |
| `styles.css` | Dark theme, system fonts, mobile-first responsive |
| `404.html` | Themed not-found page |
| `robots.txt` | Crawl + AI-agent allowlist with `Sitemap` directive |
| `sitemap.xml` | Single-URL sitemap |
| `llms.txt` | Machine-readable organizational profile and primary references for LLM agents |
| `.nojekyll` | Disables Jekyll processing on GitHub Pages |
| `.github/store-declaration.json` | Declares the data stores this repository uses: none |
| `README.md` | This file |
| `AGENTS.md` | Instruction surface for AI agents; `CLAUDE.md` imports it |

## SEO / GEO

The page advertises:

- Canonical `<link>` to `https://first-ai-movers.github.io/` and `<link rel="alternate" type="text/markdown">` to `index.md`
- Open Graph + Twitter Card metadata
- JSON-LD `Organization`, `Person` (founder), `WebSite`, `FAQPage`, `WebAPI` (Archive MCP server), and `SoftwareSourceCode` (free Apache-2.0 CLI tools) schema (Schema.org `@graph`)
- Semantic HTML, WCAG-friendly contrast, keyboard-accessible links
- `index.md` Machine View sidecar and `llms.txt` for AI answer-engine retrieval
- Explicit robots policy for major search and AI crawlers

## Scope discipline

This bridge intentionally links **only** to public, verified surfaces:

- `firstaimovers.com`, `www.firstaimovers.com`
- `radar.firstaimovers.com`
- `articles.firstaimovers.com`
- `articles-api.firstaimovers.com` (public read-only Archive MCP server)
- `github.com/First-AI-Movers`
- `github.com/First-AI-Movers/articles`
- `github.com/First-AI-Movers/access-path-audit`
- `github.com/First-AI-Movers/kev-exposure-check`
- `hpcosta.github.io`
- `drhernanicosta.com`
- `linkedin.com/in/hernani-costa-ai-ceo-firstaimovers`

Private internal repositories of the organization (covering content
intelligence, governance workflows, and public innovation research) are
intentionally **not** linked from this public bridge.

## Local preview

Open `index.html` directly, or:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Validation

Before committing changes, run `python3 scripts/check_site.py` for dependency-free
validation of internal links and fragments, sitemap targets, JSON-LD parsing,
headings, and the robots sitemap directive. This checks the static source tree
served directly by Pages; external link availability remains a separate check.

Before committing changes:

- One `<h1>`, monotonic heading order
- `xmllint --noout sitemap.xml`
- JSON-LD parses as valid JSON
- `robots.txt` includes `Sitemap:` directive
- Every `href` resolves (HEAD 200) except documented bot-protection cases
- Known bot-protected URLs that may return non-200 to automated HEAD checks even when valid:
  `https://www.linkedin.com/in/hernani-costa-ai-ceo-firstaimovers/`,
  `https://radar.firstaimovers.com`,
  `https://firstaimovers.com`,
  `https://www.firstaimovers.com`
- No secrets, tokens, or local paths in tracked files

## License

Page content © First AI Movers. Code is public; quote with attribution.

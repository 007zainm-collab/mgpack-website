# MG. Pack — Official Website (`mgpack.com.au`)

15-page high-performance static B2B website for **MG. Pack** (*Restaurant Packaging & Kitchen Supplies*, 491 Derrimut Rd, Tarneit VIC 3209, Australia), crafted in the official **Emerald & Champagne Gold** brand system (`#0F4C3A` / `#C9A23F` / `#FAF9F5` / `DM Sans`).

## Features & Retained Integrations
- **Retained Google Tag Manager & Search Console Tag:** `GTM-P239HW3R` with Consent Mode v2 (`cc_cookie`) embedded across all 15 pages.
- **Retained Enquiry Form Schema:** Compatible with the original `packaging_enquiries` fields (`name`, `business`, `email`, `phone`, `categories`, `message`, honeypot `company_website`) — supports `/hcgi/platform/api/collections/packaging_enquiries/records` when hosted on Hostinger Horizons and automatically delivers via FormSubmit AJAX to `contact@mgpack.com.au` on static hosting (GitHub Pages / Cloudflare Pages / Netlify), plus 1-click WhatsApp quote dispatch (`+61 433 867 879`).
- **SEO, AEO & GEO Ready:** Unique canonical URLs, Open Graph/Twitter cards, JSON-LD (`WholesaleStore`, `WebSite`, `SearchAction`, `BreadcrumbList`, `FAQPage`), `sitemap.xml`, `robots.txt` (with `Content-Signal` & AI answer-engine allow rules), and `llms.txt`.
- **Interactive B2B Quote Experience:** 20 trade SKUs with Carton/Pack UOM selectors, predictive search, persistent `localStorage` Quote List drawer, and 1-click industry starter bundles.

## Connecting Custom Domain (`mgpack.com.au`) on GitHub Pages
1. In GitHub repo **Settings → Pages → Custom domain**, enter `mgpack.com.au` and enable **Enforce HTTPS**.
2. Point your DNS `A` records for `@` to GitHub Pages (`185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`) and `CNAME` for `www` to `007zainm-collab.github.io`.
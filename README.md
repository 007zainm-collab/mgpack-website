# MG. Pack — Official Website & Supabase CMS (`mgpack.com.au`)

Melbourne wholesale restaurant packaging and commercial kitchen supplies website crafted in **Emerald & Champagne Gold** (`#0F4C3A` / `#C9A23F` / `#FAF9F5` / `DM Sans`) and powered by a live **Supabase** backend.

## Live Features
- **Address & Phone (Editable from `/admin/`):** `Derrimut Rd, Tarneit VIC 3029` · `0433 283 181` · `contact@mgpack.com.au`
- **Supabase Backend CMS (`/admin/`):**
  - Authenticated Admin Console (`Supabase Auth` + strict Postgres RLS on `mgpack_admins`)
  - Full **Products CRUD** (add, edit, delete products, descriptions, UOMs, and upload images to Supabase Storage `mgpack-media`) — updates the live website immediately
  - Full **Blog CMS** (publish, edit, delete articles + cover image uploads) powering `/blog/` and `/blog/post.html`
  - **Site Settings Editor** to update Address, Phone, WhatsApp, Email, and Trading Hours across every page live
  - **Enquiries Inbox** capturing customer quote submissions alongside email delivery
- **Retained Integrations:** `GTM-P239HW3R` + Consent Mode v2 (`cc_cookie`), `packaging_enquiries` form schema, `sitemap.xml`, `robots.txt`, and `llms.txt`.

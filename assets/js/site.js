/* ==========================================================================
   MG. Pack Interactive & Live Supabase Frontend Engine v3
   - Live Sync: Site Settings, Hero Media, Categories, Products, Industry Packs, FAQs, Blogs
   - Horizontal Scroll Rails (Homepage Categories + Popular Lines)
   - Interactive Industry Custom Pack Builder (restaurants-cafes, takeaway-catering)
   - Quote / Contact Dynamic Category Checkboxes + "Other" custom field
   - In-Drawer 2-Step Quote Submission + Supabase Enquiries + Email + WhatsApp
   - Dynamic Spec Tables (SKU, Product Name, Size/Capacity, Usage, Carton)
   - Dedicated Static Blog Links + Live Edit Sync
   ========================================================================== */
(function () {
  'use strict';

  const QUOTE_KEY = 'mgpack_quote_v1';
  const CONSENT_COOKIE = 'cc_cookie';
  const cfg = window.MGPACK_CONFIG || {};
  const bundles = window.MGPACK_BUNDLES || {};

  let categories = Array.isArray(window.MGPACK_CATEGORIES) ? [...window.MGPACK_CATEGORIES] : [];
  let products = Array.isArray(window.MGPACK_PRODUCTS) ? [...window.MGPACK_PRODUCTS] : [];
  let faqs = [];
  let blogs = [];
  let industries = [];

  const STATIC_CATEGORY_SLUGS = new Set(['plastic-containers', 'aluminum-foil-trays', 'food-handling-gloves', 'cling-wrap']);
  const STATIC_BLOG_SLUGS = new Set([
    'choosing-takeaway-container-sizes-melbourne-restaurants',
    'nitrile-vs-vinyl-food-handling-gloves-australia',
    'commercial-foil-and-cling-wrap-kitchen-efficiency',
    'victoria-single-use-plastics-ban-melbourne-takeaway-packaging-guide',
    'preventing-delivery-spills-uber-eats-doordash-packaging-melbourne',
    'aluminium-foil-trays-vs-plastic-containers-hot-food-heat-retention',
    'gastronorm-foil-trays-catering-portion-guide-melbourne',
    'reducing-restaurant-packaging-costs-carton-vs-pallet-buying-australia',
    'fsanz-food-contact-packaging-compliance-checklist-melbourne-kitchens',
    'commercial-cling-wrap-width-guide-33cm-vs-45cm-kitchens',
    'heavy-duty-aluminium-foil-gauge-guide-roasting-grilling-restaurants',
    'restaurant-packaging-par-levels-weekly-inventory-checklist-melbourne'
  ]);

  const ROOT = document.documentElement.getAttribute('data-root') || '';
  const resolveAsset = (p) => {
    if (!p) return ROOT + 'assets/images/hero-emerald-packaging.jpg';
    if (/^https?:\/\//i.test(p) || p.startsWith('data:')) return p;
    return ROOT + p.replace(/^\/+/, '');
  };
  const categoryHref = (slug) => STATIC_CATEGORY_SLUGS.has(slug)
    ? `${ROOT}products/${slug}.html`
    : `${ROOT}products/category.html?slug=${encodeURIComponent(slug)}`;
  const blogHref = (slug) => STATIC_BLOG_SLUGS.has(slug)
    ? `${ROOT}blog/${slug}.html`
    : `${ROOT}blog/post.html?slug=${encodeURIComponent(slug)}`;

  const esc = (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const pushDataLayer = (payload) => { window.dataLayer = window.dataLayer || []; window.dataLayer.push(payload); };

  let toastTimer = null;
  function showToast(msg) {
    let el = document.getElementById('mgToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mgToast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2800);
  }

  async function sbFetch(path) {
    if (!cfg.supabaseUrl || !cfg.supabaseKey) return null;
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: cfg.supabaseKey } });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) { return null; }
  }

  // ---------- 1. LIVE SITE SETTINGS ----------
  function safeSocialUrl(url) {
    const v = String(url || '').trim();
    return /^https?:\/\//i.test(v) ? v : '';
  }

  function renderSocialLinks() {
    const socials = cfg.socials || {};
    const defs = [
      {
        key: 'instagram',
        label: 'Instagram',
        url: safeSocialUrl(socials.instagram),
        svg: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>'
      },
      {
        key: 'facebook',
        label: 'Facebook',
        url: safeSocialUrl(socials.facebook),
        svg: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>'
      },
      {
        key: 'linkedin',
        label: 'LinkedIn',
        url: safeSocialUrl(socials.linkedin),
        svg: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>'
      },
      {
        key: 'tiktok',
        label: 'TikTok',
        url: safeSocialUrl(socials.tiktok),
        svg: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>'
      },
      {
        key: 'youtube',
        label: 'YouTube',
        url: safeSocialUrl(socials.youtube),
        svg: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>'
      },
      {
        key: 'x',
        label: 'X',
        url: safeSocialUrl(socials.x),
        svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/></svg>'
      }
    ];
    const waDigits = String(cfg.whatsappNumber || '').replace(/\D/g, '');
    if (waDigits) {
      defs.push({
        key: 'whatsapp',
        label: 'WhatsApp',
        url: `https://wa.me/${waDigits}`,
        svg: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>'
      });
    }
    const html = defs.filter((d) => d.url).map((d) =>
      `<a class="social-icon-btn" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer" aria-label="MG. Pack on ${esc(d.label)}" title="${esc(d.label)}">${d.svg}</a>`
    ).join('');
    document.querySelectorAll('[data-social-links]').forEach((wrap) => {
      wrap.innerHTML = html;
      wrap.style.display = html ? '' : 'none';
    });
  }

  function applySiteSettings(s) {
    if (!s) return;
    cfg.phoneDisplay = s.phone_display || cfg.phoneDisplay;
    cfg.phoneRaw = s.phone_raw || cfg.phoneRaw;
    cfg.whatsappNumber = s.whatsapp_number || cfg.whatsappNumber;
    cfg.email = s.email || cfg.email;
    cfg.tradingHours = s.trading_hours || cfg.tradingHours;
    cfg.serviceAreaNote = s.service_area_note || cfg.serviceAreaNote;
    cfg.address = {
      street: s.address_street || cfg.address.street,
      locality: s.address_locality || cfg.address.locality,
      region: s.address_region || cfg.address.region,
      postalCode: s.address_postcode || cfg.address.postalCode,
      country: s.address_country || cfg.address.country,
      full: s.address_full || cfg.address.full
    };
    cfg.socials = {
      instagram: s.social_instagram || '',
      facebook: s.social_facebook || '',
      linkedin: s.social_linkedin || '',
      tiktok: s.social_tiktok || '',
      youtube: s.social_youtube || '',
      x: s.social_x || ''
    };
    const telHref = `tel:${cfg.phoneRaw.replace(/\s+/g, '')}`;
    const mailHref = `mailto:${cfg.email}`;
    const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cfg.address.full + ', Australia')}`;
    document.querySelectorAll('[data-bind-phone]').forEach((el) => { el.textContent = cfg.phoneDisplay; if (el.tagName === 'A') el.setAttribute('href', telHref); });
    document.querySelectorAll('[data-bind-phone-href]').forEach((el) => el.setAttribute('href', telHref));
    document.querySelectorAll('[data-bind-email]').forEach((el) => { el.textContent = cfg.email; if (el.tagName === 'A') el.setAttribute('href', mailHref); });
    document.querySelectorAll('[data-bind-address]').forEach((el) => { el.textContent = cfg.address.full; if (el.tagName === 'A') el.setAttribute('href', mapsHref); });
    document.querySelectorAll('[data-bind-hours]').forEach((el) => { el.textContent = cfg.tradingHours; });
    document.querySelectorAll('[data-bind-area]').forEach((el) => { el.textContent = cfg.serviceAreaNote; });
    renderSocialLinks();
    updateQuoteUI();
  }

  function mapDbCategory(r) {
    const warmMap = (window.MGPACK_USE_WARM_MEDIA && window.MGPACK_WARM_THEME_MEDIA && window.MGPACK_WARM_THEME_MEDIA.categories) || {};
    return {
      id: r.id, slug: r.slug, name: r.name, tag: r.tag || 'Commercial Range',
      image: warmMap[r.slug] || r.image_url || 'assets/images/warm-hero-maison.jpg',
      shortDesc: r.short_desc || '', heroSubtitle: r.hero_subtitle || r.short_desc || ''
    };
  }
  const priceGuide = window.MGPACK_PRICE_GUIDE || {};
  function getGuidePrice(prod) {
    if (!prod) return null;
    if (typeof prod.guidePriceAud === 'number') return prod.guidePriceAud;
    if (typeof priceGuide[prod.sku] === 'number') return priceGuide[prod.sku];
    return null;
  }

  function mapDbProduct(r) {
    const warmMap = (window.MGPACK_USE_WARM_MEDIA && window.MGPACK_WARM_THEME_MEDIA && window.MGPACK_WARM_THEME_MEDIA.categories) || {};
    return {
      id: r.id, sku: r.sku, name: r.name, category: r.category_slug, categoryName: r.category_name,
      subGroup: r.sub_group || '', image: warmMap[r.category_slug] || r.image_url || 'assets/images/warm-hero-maison.jpg',
      sizeCapacity: r.size_capacity || r.dimensions || '',
      recommendedUsage: r.recommended_usage || r.summary || '',
      dimensions: r.dimensions || r.size_capacity || '', material: r.material || '',
      badges: Array.isArray(r.badges) ? r.badges : [],
      uoms: Array.isArray(r.uoms) && r.uoms.length ? r.uoms : ['Carton'],
      summary: r.summary || '', description: r.description || '',
      guidePriceAud: typeof priceGuide[r.sku] === 'number' ? priceGuide[r.sku] : null,
      isPopular: Boolean(r.is_popular || r.is_featured)
    };
  }

  function categoryIconSvg(slug) {
    if (slug === 'plastic-containers') {
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="8" width="18" height="11" rx="2"/><path d="M2 8h20M7 4h10l1 4H6l1-4z"/></svg>';
    }
    if (slug === 'aluminum-foil-trays') {
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3 10h18l-2 9H5l-2-9z"/><path d="M2 7h20v3H2z"/></svg>';
    }
    if (slug === 'food-handling-gloves') {
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-4 0v4M14 10V4a2 2 0 0 0-4 0v6M10 10V5a2 2 0 0 0-4 0v9a6 6 0 0 0 12 0v-3"/></svg>';
    }
    if (slug === 'cling-wrap') {
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><ellipse cx="7" cy="12" rx="3" ry="6"/><path d="M7 6h10a3 6 0 0 1 0 12H7"/></svg>';
    }
    return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>';
  }

  // ---------- 2. RENDER DYNAMIC CATEGORIES EVERYWHERE (HOME RAIL, CAT BAR, MEGA MENU, FOOTER, CHECKBOXES, CAT PAGES) ----------
  function renderDynamicCategories() {
    // A0. TPP Products Hover Dropdown (live-synced from Admin Categories!)
    document.querySelectorAll('[data-products-dropdown]').forEach((menu) => {
      menu.innerHTML = categories.map((c) =>
        `<a class="tpp-drop-link" href="${categoryHref(c.slug)}">${categoryIconSvg(c.slug)}<span>${esc(c.name)}</span></a>`
      ).join('') + `<a class="tpp-drop-link tpp-drop-all" href="${ROOT}products/index.html"><span>View All Products</span><span>→</span></a>`;
    });

    // A0b. Legacy Tier-2 Sage-Mint Category Navigation Bar (if present)
    document.querySelectorAll('[data-category-bar]').forEach((bar) => {
      const currentPath = window.location.pathname;
      bar.innerHTML = categories.map((c) => {
        const href = categoryHref(c.slug);
        const isActive = currentPath.includes(c.slug);
        return `<a class="tpp-cat-link ${isActive ? 'is-active' : ''}" href="${href}">${categoryIconSvg(c.slug)}<span>${esc(c.name)}</span></a>`;
      }).join('') + `<a class="tpp-cat-link ${currentPath.endsWith('/products/') || currentPath.endsWith('/products/index.html') ? 'is-active' : ''}" href="${ROOT}products/index.html"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg><span>All Products</span></a>`;
    });

    // A. Homepage Category Grid (Luxury Maison Cards when .lux-collection-grid, TPP Circular Tiles when .tpp-cat-grid, else legacy .cat-card)
    const homeRail = document.getElementById('homeCatRail');
    if (homeRail) {
      if (homeRail.classList.contains('lux-collection-grid')) {
        homeRail.innerHTML = categories.map((c) => `
          <a class="lux-col-card" href="${categoryHref(c.slug)}">
            <div class="lux-col-media">
              <img src="${resolveAsset(c.image)}" alt="${esc(c.name)}" loading="lazy"/>
            </div>
            <div class="lux-col-body">
              <h3>${esc(c.name)}</h3>
            </div>
          </a>`).join('');
      } else if (homeRail.classList.contains('tpp-cat-grid')) {
        homeRail.innerHTML = categories.map((c) => `
          <a class="tpp-cat-tile" href="${categoryHref(c.slug)}">
            <span class="tpp-cat-circle"><img src="${resolveAsset(c.image)}" alt="${esc(c.name)}" loading="lazy"/></span>
            <h3>${esc(c.name)}</h3>
          </a>`).join('');
      } else {
        homeRail.innerHTML = categories.map((c) => `
          <a class="cat-card" href="${categoryHref(c.slug)}">
            <div class="cat-card-media"><img src="${resolveAsset(c.image)}" alt="${esc(c.name)}" loading="lazy"/></div>
            <div class="cat-card-body">
              <h3>${esc(c.name)}</h3>
              <p>${esc(c.shortDesc)}</p>
              <div class="cat-card-foot"><span>${esc(c.tag || 'Commercial Range')}</span><span>Browse →</span></div>
            </div>
          </a>`).join('');
      }
    }

    // B. Footer Products Column (product categories directly) + Mobile Accordion Categories
    document.querySelectorAll('[data-footer-categories]').forEach((ul) => {
      ul.innerHTML = categories.map((c) => `<li><a href="${categoryHref(c.slug)}">${esc(c.name)}</a></li>`).join('');
    });
    document.querySelectorAll('[data-mobile-categories]').forEach((wrap) => {
      wrap.innerHTML = categories.map((c) => `<li><a href="${categoryHref(c.slug)}">${esc(c.name)}</a></li>`).join('');
    });

    // C. Mega Menu Left Category List
    const megaLeft = document.getElementById('megaCatList');
    if (megaLeft) {
      megaLeft.innerHTML = categories.map((c, idx) =>
        `<button type="button" class="mega-cat-btn ${idx === 0 ? 'is-active' : ''}" data-mega-cat="${esc(c.slug)}"><span>${esc(c.name)}</span><span>→</span></button>`
      ).join('') + `<a class="mega-cat-btn" href="${ROOT}products/index.html" style="margin-top:6px; border-top:1px solid var(--rule); border-radius:0; padding-top:12px; color:var(--emerald);"><strong>View Full Catalogue</strong><span>→</span></a>`;
      bindMegaMenuCats();
    }

    // D. Catalogue Sidebar Filter Buttons
    const sidebarCats = document.getElementById('catalogueSidebarCats');
    if (sidebarCats) {
      sidebarCats.innerHTML = `<button type="button" class="filter-btn is-active" data-filter-cat="all"><span>All Categories</span><span data-cat-count="all">${products.length}</span></button>` +
        categories.map((c) => `<button type="button" class="filter-btn" data-filter-cat="${esc(c.slug)}"><span>${esc(c.name)}</span><span data-cat-count="${esc(c.slug)}">${products.filter((p) => p.category === c.slug).length}</span></button>`).join('');
      bindCatalogueFilterButtons();
    }

    // E. Quote & Contact Forms Dynamic Category Checkboxes + "Other" Option (Item #5)
    document.querySelectorAll('[data-dynamic-cat-checks]').forEach((wrap) => {
      const checkedBefore = new Set(Array.from(wrap.querySelectorAll('input[type="checkbox"]:checked')).map((i) => i.value));
      wrap.innerHTML = categories.map((c) => `
        <label class="check-pill">
          <input type="checkbox" name="categories" value="${esc(c.name)}" ${checkedBefore.has(c.name) ? 'checked' : ''}/>
          <span>${esc(c.name)}</span>
        </label>`).join('') + `
        <label class="check-pill">
          <input type="checkbox" name="categories" value="Other" data-other-cat-toggle ${checkedBefore.has('Other') ? 'checked' : ''}/>
          <span>Other</span>
        </label>
        <div class="field" data-other-cat-box style="grid-column:1 / -1; margin:4px 0 0; display:${checkedBefore.has('Other') ? 'flex' : 'none'};">
          <label style="font-size:12.5px;">Specify other product or category</label>
          <input type="text" name="other_category" maxlength="200" placeholder="e.g. Paper carry bags, coffee cups, bamboo skewers…"/>
        </div>`;
      wrap.querySelector('[data-other-cat-toggle]')?.addEventListener('change', (e) => {
        const box = wrap.querySelector('[data-other-cat-box]');
        if (box) box.style.display = e.target.checked ? 'flex' : 'none';
      });
    });

    // F. Update Category Page Hero Image, Title & Subtitle (both static pages & universal products/category.html?slug=...)
    const pageHeroEl = document.querySelector('[data-cat-hero-slug]');
    if (pageHeroEl) {
      let slug = pageHeroEl.getAttribute('data-cat-hero-slug');
      if (slug === 'dynamic') slug = new URLSearchParams(window.location.search).get('slug') || (categories[0] && categories[0].slug) || 'plastic-containers';
      const cat = categories.find((c) => c.slug === slug);
      if (cat) {
        const img = pageHeroEl.querySelector('[data-cat-hero-img]');
        const title = pageHeroEl.querySelector('[data-cat-hero-title]');
        const sub = pageHeroEl.querySelector('[data-cat-hero-sub]');
        const tag = pageHeroEl.querySelector('[data-cat-hero-tag]');
        const crumb = document.getElementById('dynamicCatCrumb');
        if (img) { img.src = resolveAsset(cat.image); img.alt = cat.name; }
        if (title && pageHeroEl.getAttribute('data-cat-hero-slug') === 'dynamic') title.textContent = `${cat.name}.`;
        if (sub && cat.heroSubtitle) sub.textContent = cat.heroSubtitle;
        if (tag && cat.tag) tag.textContent = cat.tag;
        if (crumb) crumb.textContent = cat.name;
        if (pageHeroEl.getAttribute('data-cat-hero-slug') === 'dynamic') {
          document.title = `${cat.name} Wholesale Melbourne | MG. Pack`;
          document.querySelector('[data-sku-grid]')?.setAttribute('data-sku-grid', cat.slug);
          document.querySelector('[data-spec-table]')?.setAttribute('data-spec-table', cat.slug);
        }
      }
    }
  }

  // ---------- 3. QUOTE STORE & IN-DRAWER 2-STEP SUBMISSION ----------
  function loadQuote() {
    try { const parsed = JSON.parse(localStorage.getItem(QUOTE_KEY) || '[]'); return Array.isArray(parsed) ? parsed : []; } catch (_) { return []; }
  }
  function saveQuote(items) {
    try { localStorage.setItem(QUOTE_KEY, JSON.stringify(items)); } catch (_) {}
    updateQuoteUI();
  }
  function addToQuote(sku, uom, qty) {
    const prod = products.find((p) => p.sku === sku);
    if (!prod) return;
    const quantity = Math.max(1, parseInt(qty, 10) || 1);
    const selectedUom = uom || prod.uoms[0];
    const items = loadQuote();
    const existing = items.find((i) => i.sku === sku && i.uom === selectedUom);
    if (existing) existing.qty += quantity;
    else items.push({ sku: prod.sku, name: prod.name, categoryName: prod.categoryName, uom: selectedUom, qty: quantity });
    saveQuote(items);
    pushDataLayer({ event: 'add_to_quote', sku: prod.sku, item_name: prod.name, uom: selectedUom, quantity });
    showToast(`Added ${quantity} × ${prod.sku} to Quote List`);
  }
  function addBundleToQuote(bundleKey) {
    const bundle = bundles[bundleKey];
    if (!bundle) return;
    bundle.items.forEach((it) => addToQuote(it.sku, it.uom, it.qty));
    showToast(`Added "${bundle.label}" to Quote List`);
    openQuoteDrawer();
  }
  function removeQuoteItem(index) { const items = loadQuote(); items.splice(index, 1); saveQuote(items); }
  function updateQuoteQty(index, delta) { const items = loadQuote(); if (!items[index]) return; items[index].qty = Math.max(1, items[index].qty + delta); saveQuote(items); }
  function buildQuoteSummaryText(items) {
    return items.length ? `Requested Supply List:\n${items.map((i) => `- [${i.sku}] ${i.name} | ${i.uom} × ${i.qty}`).join('\n')}` : '';
  }
  function buildWhatsAppUrl(customText) {
    const items = loadQuote();
    const body = customText || (items.length
      ? `Hi MG. Pack, I'd like a wholesale quote for:\n\n${buildQuoteSummaryText(items)}\n\nPlease confirm trade pricing and stock.`
      : `Hi MG. Pack, I'd like to enquire about wholesale restaurant packaging supplies in Melbourne.`);
    return `https://wa.me/${cfg.whatsappNumber || '61433283181'}?text=${encodeURIComponent(body)}`;
  }

  function updateQuoteUI() {
    const items = loadQuote();
    const totalCount = items.reduce((sum, i) => sum + (i.qty || 1), 0);
    document.querySelectorAll('[data-quote-count]').forEach((el) => { el.textContent = String(totalCount); });

    const drawerBody = document.getElementById('quoteDrawerBody');
    const drawerWa = document.getElementById('quoteDrawerWa');
    const drawerNextBtn = document.getElementById('drawerNextStepBtn');
    const drawerCountNote = document.getElementById('drawerStep2Summary');
    if (drawerBody) {
      if (!items.length) {
        drawerBody.innerHTML = `<div style="text-align:center; padding:32px 12px;">
          <p style="font-weight:700; font-size:15.5px; margin-bottom:6px;">Your quote list is empty</p>
          <p style="font-size:13.5px; color:var(--quiet); margin-bottom:16px;">Browse our range and click <strong>Add to Quote</strong> to build your supply list.</p>
          <a class="btn btn-primary btn-sm" href="${ROOT}products/index.html">Browse Catalogue →</a>
        </div>`;
        if (drawerNextBtn) drawerNextBtn.disabled = true;
      } else {
        drawerBody.innerHTML = items.map((it, idx) => `
          <div class="drawer-item">
            <div class="drawer-item-top">
              <div>
                <span class="sku-badge" style="margin-bottom:5px;">${esc(it.sku)}</span>
                <h4>${esc(it.name)}</h4>
                <p style="font-size:12px; color:var(--quiet); margin-top:2px;">${esc(it.uom)}</p>
              </div>
              <button type="button" class="drawer-remove" data-remove-quote="${idx}">Remove</button>
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between;">
              <span style="font-size:12px; color:var(--quiet);">${esc(it.categoryName)}</span>
              <div class="qty-stepper">
                <button type="button" data-quote-delta="-1" data-quote-idx="${idx}">−</button>
                <input type="text" readonly value="${it.qty}" aria-label="Quantity"/>
                <button type="button" data-quote-delta="1" data-quote-idx="${idx}">+</button>
              </div>
            </div>
          </div>`).join('');
        if (drawerNextBtn) drawerNextBtn.disabled = false;
      }
    }
    if (drawerCountNote) {
      drawerCountNote.innerHTML = items.length
        ? `<strong>${items.length} item${items.length > 1 ? 's' : ''} (${totalCount} units)</strong> selected:<div style="margin-top:6px; font-size:12px; color:var(--quiet);">${items.map((i) => `• ${esc(i.sku)} — ${esc(i.name)} (${esc(i.uom)} × ${i.qty})`).join('<br/>')}</div>`
        : 'No items selected yet.';
    }
    if (drawerWa) drawerWa.setAttribute('href', buildWhatsAppUrl());

    const pageList = document.getElementById('quotePageItems');
    const quoteMsgField = document.getElementById('quoteMessageField');
    if (pageList) {
      if (!items.length) {
        pageList.innerHTML = `<div style="background:var(--white); border:1px dashed var(--rule-strong); border-radius:8px; padding:24px; text-align:center;">
          <h3 style="font-size:17px; margin-bottom:6px;">Your quote list is ready for products</h3>
          <p style="color:var(--quiet); font-size:14px; margin-bottom:16px;">Submit the enquiry form directly, or browse our trade catalogue to add exact SKUs &amp; carton quantities.</p>
          <a class="btn btn-primary btn-sm" href="${ROOT}products/index.html">Browse Catalogue →</a>
        </div>`;
      } else {
        pageList.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <strong style="color:var(--emerald); font-size:14px;">${items.length} line item${items.length > 1 ? 's' : ''} (${totalCount} units)</strong>
            <button type="button" class="drawer-remove" id="clearQuoteAllBtn">Clear list</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${items.map((it, idx) => `
              <div class="drawer-item" style="flex-direction:row; align-items:center; justify-content:space-between; flex-wrap:wrap;">
                <div><span class="sku-badge">${esc(it.sku)}</span><strong style="display:block; margin-top:4px; font-size:14px;">${esc(it.name)}</strong><span style="font-size:12px; color:var(--quiet);">${esc(it.uom)}</span></div>
                <div style="display:flex; align-items:center; gap:10px;">
                  <div class="qty-stepper"><button type="button" data-quote-delta="-1" data-quote-idx="${idx}">−</button><input type="text" readonly value="${it.qty}"/><button type="button" data-quote-delta="1" data-quote-idx="${idx}">+</button></div>
                  <button type="button" class="drawer-remove" data-remove-quote="${idx}">Remove</button>
                </div>
              </div>`).join('')}
          </div>`;
      }
      if (quoteMsgField && items.length && !quoteMsgField.dataset.userEdited) {
        quoteMsgField.value = `${buildQuoteSummaryText(items)}\n\nMelbourne delivery suburb / notes: `;
      }
      const catNames = new Set(items.map((i) => i.categoryName.toLowerCase()));
      document.querySelectorAll('input[name="categories"]').forEach((cb) => { if (catNames.has(cb.value.toLowerCase())) cb.checked = true; });
    }
    document.querySelectorAll('[data-wa-quote]').forEach((a) => a.setAttribute('href', buildWhatsAppUrl()));
  }

  function setDrawerStep(step) {
    const s1 = document.getElementById('drawerStep1');
    const s2 = document.getElementById('drawerStep2');
    const f1 = document.getElementById('drawerFoot1');
    if (!s1 || !s2) return;
    const isStep2 = step === 2;
    s1.style.display = isStep2 ? 'none' : 'flex';
    if (f1) f1.style.display = isStep2 ? 'none' : 'flex';
    s2.style.display = isStep2 ? 'flex' : 'none';
  }
  function openQuoteDrawer() {
    setDrawerStep(1);
    const drawer = document.getElementById('quoteDrawer');
    document.getElementById('quoteDrawerBackdrop')?.classList.add('is-open');
    if (drawer) { drawer.inert = false; drawer.removeAttribute('aria-hidden'); drawer.classList.add('is-open'); }
    document.body.style.overflow = 'hidden';
  }
  function closeQuoteDrawer() {
    const drawer = document.getElementById('quoteDrawer');
    document.getElementById('quoteDrawerBackdrop')?.classList.remove('is-open');
    if (drawer) { drawer.classList.remove('is-open'); drawer.inert = true; drawer.setAttribute('aria-hidden', 'true'); }
    document.body.style.overflow = '';
    setDrawerStep(1);
  }

  // ---------- 4. SKU CARDS, POPULAR LINES SCROLL RAIL & LIVE SPEC TABLES ----------
  function renderSkuCard(prod, opts) {
    const compact = Boolean(opts && typeof opts === 'object' && opts.compact);
    const idSuffix = (opts && typeof opts === 'object' && opts.idSuffix) ? String(opts.idSuffix) : '';
    const pAud = getGuidePrice(prod);
    const priceLine = !compact && pAud !== null
      ? `<p style="font-size:12.5px; font-weight:700; color:var(--gold-text); margin-top:2px;">Guide: From $${pAud.toFixed(2)} AUD / carton <span style="font-weight:500; color:var(--quiet);">(ex GST)</span></p>`
      : '';
    return `
      <article class="sku-card" data-sku-card="${esc(prod.sku)}" data-cat="${esc(prod.category)}">
        <div class="sku-card-top">
          <span class="sku-badge">${esc(prod.sku)}</span>
          <span style="font-size:11.5px; font-weight:600; color:var(--gold-text);">${esc(prod.subGroup || prod.categoryName)}</span>
        </div>
        <div class="sku-card-img"><img src="${resolveAsset(prod.image)}" alt="${esc(prod.name)}" loading="lazy"/></div>
        <div>
          <h3>${esc(prod.name)}</h3>
          ${compact ? '' : `<p class="sku-dims" style="margin-top:3px; color:var(--emerald); font-weight:600;">${esc(prod.sizeCapacity || prod.dimensions)}</p>`}
          ${priceLine}
        </div>
        ${compact ? '' : `<p style="font-size:13px; color:var(--quiet); line-height:1.5;">${esc(prod.recommendedUsage || prod.summary)}</p>`}
        ${!compact && prod.badges.length ? `<div class="sku-badges">${prod.badges.map((b) => `<span class="sku-mini-tag">${esc(b)}</span>`).join('')}</div>` : ''}
        <div class="sku-controls">
          <div>
            <label class="uom-label" for="uom-${esc(prod.sku)}${esc(idSuffix)}">Unit of Measure</label>
            <select class="uom-select" id="uom-${esc(prod.sku)}${esc(idSuffix)}" data-uom-for="${esc(prod.sku)}">
              ${prod.uoms.map((u) => `<option value="${esc(u)}">${esc(u)}</option>`).join('')}
            </select>
          </div>
          <div class="qty-row">
            <div class="qty-stepper">
              <button type="button" data-card-step="-1" aria-label="Decrease quantity">−</button>
              <input type="number" min="1" max="999" value="1" data-qty-for="${esc(prod.sku)}" aria-label="Quantity"/>
              <button type="button" data-card-step="1" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-add-sku="${esc(prod.sku)}">Add to Quote</button>
          </div>
        </div>
      </article>`;
  }

  let rerenderCatalogueFn = null;
  function renderAllProductGrids() {
    document.querySelectorAll('[data-sku-grid]').forEach((container) => {
      const mode = container.getAttribute('data-sku-grid');
      let list = [];
      if (mode === 'popular' || mode === 'featured') {
        list = products.filter((p) => p.isPopular);
        if (!list.length) list = products.slice(0, 6);
      } else {
        list = products.filter((p) => p.category === mode);
      }
      const isCompact = container.hasAttribute('data-sku-compact') || mode === 'popular' || mode === 'featured';
      const isMarquee = container.hasAttribute('data-sku-marquee');
      if (isMarquee && list.length) {
        const groupA = `<div class="popular-marquee-group">${list.map((p) => renderSkuCard(p, { compact: isCompact })).join('')}</div>`;
        const groupB = `<div class="popular-marquee-group" aria-hidden="true">${list.map((p) => renderSkuCard(p, { compact: isCompact, idSuffix: '-dup' })).join('')}</div>`;
        container.innerHTML = groupA + groupB;
        container.style.setProperty('--marquee-duration', `${Math.max(22, list.length * 6.5)}s`);
      } else {
        container.innerHTML = list.length
          ? list.map((p) => renderSkuCard(p, { compact: isCompact })).join('')
          : `<p style="color:var(--quiet);">No products currently listed in this category.</p>`;
      }
    });

    document.querySelectorAll('[data-cat-count]').forEach((el) => {
      const slug = el.getAttribute('data-cat-count');
      el.textContent = slug === 'all' ? String(products.length) : String(products.filter((p) => p.category === slug).length);
    });

    // Live-Sync ALL Category Specification Tables (SKU | Product Name | Size / Capacity | Usage | Carton)
    document.querySelectorAll('[data-spec-table]').forEach((tbody) => {
      const targetCat = tbody.getAttribute('data-spec-table');
      const rows = targetCat === 'all' ? products : products.filter((p) => p.category === targetCat);
      if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--quiet);">No products added to this category yet.</td></tr>`;
        return;
      }
      tbody.innerHTML = rows.map((p) => `
        <tr>
          <td><span class="sku-badge">${esc(p.sku)}</span></td>
          <td><strong>${esc(p.name)}</strong></td>
          <td>${esc(p.sizeCapacity || p.dimensions || '—')}</td>
          <td>${esc(p.recommendedUsage || p.summary || '—')}</td>
          <td>${esc((p.uoms && p.uoms[0]) || 'Carton')}</td>
        </tr>`).join('');
    });

    if (typeof rerenderCatalogueFn === 'function') rerenderCatalogueFn();
    renderIndustryPackBuilder();
  }

  // ---------- 5. INTERACTIVE INDUSTRY PACK BUILDER (ITEM #4) ----------
  const packSelections = new Map();
  let packCatFilter = 'all';

  function renderIndustryPackBuilder() {
    const root = document.getElementById('industryPackBuilder');
    if (!root) return;
    const indSlug = root.getAttribute('data-industry-slug');
    const indRec = industries.find((i) => i.slug === indSlug);

    // Update Hero Image, Title & Subtitle live from Supabase mgpack_industry_pages
    if (indRec) {
      const heroImg = document.getElementById('industryHeroImg');
      const heroTitle = document.getElementById('industryHeroTitle');
      const heroSub = document.getElementById('industryHeroSub');
      if (heroImg && indRec.hero_image_url) heroImg.src = resolveAsset(indRec.hero_image_url);
      if (heroTitle && indRec.title) heroTitle.textContent = indRec.title;
      if (heroSub && indRec.subtitle) heroSub.textContent = indRec.subtitle;
      if (!root.dataset.defaultsLoaded && Array.isArray(indRec.default_skus) && products.length) {
        root.dataset.defaultsLoaded = '1';
        indRec.default_skus.forEach((sku) => {
          const p = products.find((x) => x.sku === sku);
          if (p) packSelections.set(p.sku, { sku: p.sku, uom: p.uoms[0], qty: 1 });
        });
      }
    }

    const catBar = document.getElementById('packCatFilters');
    if (catBar) {
      catBar.innerHTML = `<button type="button" class="btn btn-sm ${packCatFilter === 'all' ? 'btn-primary' : 'btn-outline'}" data-pack-cat="all">All Categories (${products.length})</button>` +
        categories.map((c) => `<button type="button" class="btn btn-sm ${packCatFilter === c.slug ? 'btn-primary' : 'btn-outline'}" data-pack-cat="${esc(c.slug)}">${esc(c.name)}</button>`).join('');
    }

    const grid = document.getElementById('packBuilderGrid');
    if (grid) {
      const filtered = packCatFilter === 'all' ? products : products.filter((p) => p.category === packCatFilter);
      grid.innerHTML = filtered.map((p) => {
        const picked = packSelections.get(p.sku);
        return `
          <div class="pack-item-card ${picked ? 'is-picked' : ''}" data-pack-sku="${esc(p.sku)}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="pack-pick-label">
                <input type="checkbox" data-pack-check="${esc(p.sku)}" ${picked ? 'checked' : ''}/>
                <span>${picked ? 'In Your Pack' : 'Select for Pack'}</span>
              </label>
              <span class="sku-badge">${esc(p.sku)}</span>
            </div>
            <div style="display:flex; gap:12px; align-items:center;">
              <img src="${resolveAsset(p.image)}" alt="${esc(p.name)}" style="width:68px; height:52px; object-fit:cover; border-radius:4px; border:1px solid var(--rule); flex-shrink:0;"/>
              <div>
                <strong style="font-size:14px; line-height:1.28; display:block;">${esc(p.name)}</strong>
                <span style="font-size:12px; color:var(--quiet);">${esc(p.sizeCapacity || p.dimensions)}</span>
              </div>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 90px; gap:8px; margin-top:auto;">
              <select class="uom-select" data-pack-uom="${esc(p.sku)}">
                ${p.uoms.map((u) => `<option value="${esc(u)}" ${picked && picked.uom === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}
              </select>
              <input type="number" min="1" max="999" value="${picked ? picked.qty : 1}" data-pack-qty="${esc(p.sku)}" style="padding:7px 8px; border:1px solid var(--rule-strong); border-radius:4px; text-align:center; font-weight:700;"/>
            </div>
          </div>`;
      }).join('');
    }
    updatePackSummaryBar();
  }

  function updatePackSummaryBar() {
    const countEl = document.getElementById('packSelectedCount');
    const addBtn = document.getElementById('btnAddCustomPack');
    if (countEl) countEl.textContent = `${packSelections.size} product${packSelections.size === 1 ? '' : 's'} selected for your custom pack`;
    if (addBtn) addBtn.disabled = packSelections.size === 0;
  }

  // ---------- 6. LIVE FAQs (HOMEPAGE + FAQ HUB + FAQPage JSON-LD) ----------
  function renderDynamicFaqs() {
    if (!faqs.length) return;
    const homeFaq = document.getElementById('homeFaqList');
    if (homeFaq) {
      const homeItems = faqs.filter((f) => f.show_on_home);
      const list = homeItems.length ? homeItems : faqs.slice(0, 4);
      homeFaq.innerHTML = list.map((f) => `
        <details class="faq-item">
          <summary>${esc(f.question)}<span class="faq-plus">+</span></summary>
          <div class="faq-body">${esc(f.answer)}</div>
        </details>`).join('');
    }

    const fullFaq = document.getElementById('fullFaqSections');
    if (fullFaq) {
      const grouped = new Map();
      faqs.forEach((f) => {
        const sec = f.section || 'General';
        if (!grouped.has(sec)) grouped.set(sec, []);
        grouped.get(sec).push(f);
      });
      fullFaq.innerHTML = Array.from(grouped.entries()).map(([sec, list], sIdx) => `
        <div>
          <span class="kicker">${esc(sec)}</span>
          <div class="faq-list">
            ${list.map((f, i) => `
              <details class="faq-item" ${sIdx === 0 && i === 0 ? 'open' : ''}>
                <summary>${esc(f.question)}<span class="faq-plus">+</span></summary>
                <div class="faq-body">${esc(f.answer)}</div>
              </details>`).join('')}
          </div>
        </div>`).join('');
    }
  }

  // ---------- 7. CATALOGUE PAGE ----------
  let activeCatalogueCat = 'all';
  let activeCatalogueQuery = '';
  let activeCatalogueSort = 'recommended';

  function bindCatalogueFilterButtons() {
    document.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.onclick = () => {
        activeCatalogueCat = btn.getAttribute('data-filter-cat');
        if (rerenderCatalogueFn) rerenderCatalogueFn();
      };
    });
  }

  function initCataloguePage() {
    const catGrid = document.getElementById('catalogueGrid');
    if (!catGrid) return;
    const urlParams = new URLSearchParams(window.location.search);
    activeCatalogueCat = urlParams.get('category') || 'all';
    activeCatalogueQuery = urlParams.get('q') || '';
    const searchInput = document.getElementById('catalogueSearch');
    const sortSelect = document.getElementById('catalogueSort');
    const countEl = document.getElementById('catalogueCount');
    if (searchInput && activeCatalogueQuery) searchInput.value = activeCatalogueQuery;

    function renderCatalogue() {
      const q = activeCatalogueQuery.trim().toLowerCase();
      let filtered = products.filter((p) => {
        const catOk = activeCatalogueCat === 'all' || p.category === activeCatalogueCat;
        const qOk = !q || [p.sku, p.name, p.categoryName, p.subGroup, p.sizeCapacity, p.recommendedUsage, p.material, p.summary, ...p.badges].join(' ').toLowerCase().includes(q);
        return catOk && qOk;
      });
      if (activeCatalogueSort === 'name') filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
      if (activeCatalogueSort === 'sku') filtered = [...filtered].sort((a, b) => a.sku.localeCompare(b.sku));
      if (countEl) countEl.textContent = `Showing ${filtered.length} of ${products.length} trade packaging lines`;
      catGrid.innerHTML = filtered.length
        ? filtered.map((p) => renderSkuCard(p)).join('')
        : `<div style="grid-column:1/-1; background:var(--white); border:1px solid var(--rule); border-radius:8px; padding:36px; text-align:center;">
            <h3 style="margin-bottom:8px;">No matching SKUs found</h3>
            <p style="color:var(--quiet); margin-bottom:14px;">Looking for a specific size or custom product? Send us your supply list.</p>
            <a class="btn btn-primary btn-sm" href="${ROOT}request-a-quote.html">Request a Custom Quote →</a>
          </div>`;
      document.querySelectorAll('[data-filter-cat]').forEach((btn) => btn.classList.toggle('is-active', btn.getAttribute('data-filter-cat') === activeCatalogueCat));
    }

    rerenderCatalogueFn = renderCatalogue;
    bindCatalogueFilterButtons();
    searchInput?.addEventListener('input', (e) => { activeCatalogueQuery = e.target.value; renderCatalogue(); });
    sortSelect?.addEventListener('change', (e) => { activeCatalogueSort = e.target.value; renderCatalogue(); });
    document.querySelectorAll('[data-density]').forEach((btn) => {
      btn.addEventListener('click', () => {
        catGrid.classList.toggle('cols-3', btn.getAttribute('data-density') === '3');
        document.querySelectorAll('[data-density]').forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });
    renderCatalogue();
  }

  // ---------- 8. BLOGS (DEDICATED STATIC URLS + LIVE HYDRATION) ----------
  function formatAuDate(iso) {
    if (!iso) return '';
    try { return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (_) { return ''; }
  }
  function renderBlogCard(post) {
    const href = blogHref(post.slug);
    return `
      <article class="blog-card">
        <a class="blog-card-img" href="${href}"><img src="${resolveAsset(post.cover_image_url)}" alt="${esc(post.title)}" loading="lazy"/></a>
        <div class="blog-card-body">
          <div class="blog-meta">${esc(post.category)} · ${formatAuDate(post.published_at)} · ${post.reading_minutes || 4} min read</div>
          <h3><a href="${href}">${esc(post.title)}</a></h3>
          <p>${esc(post.excerpt)}</p>
          <a class="card-link" href="${href}">Read article →</a>
        </div>
      </article>`;
  }

  function renderCompactBlogCard(post) {
    const href = blogHref(post.slug);
    const imgHtml = post.cover_image_url
      ? `<span class="blog-compact-thumb"><img src="${resolveAsset(post.cover_image_url)}" alt="${esc(post.title)}" loading="lazy"/></span>`
      : '';
    return `
      <a class="blog-compact-card" href="${href}">
        ${imgHtml}
        <span class="blog-compact-body">
          <span class="blog-compact-cat">${esc(post.category || 'Packaging Guide')}</span>
          <h3>${esc(post.title)}</h3>
        </span>
      </a>`;
  }

  function renderBlogViews() {
    const homeBlogGrid = document.getElementById('homeBlogGrid');
    if (homeBlogGrid && blogs.length) {
      homeBlogGrid.innerHTML = homeBlogGrid.hasAttribute('data-blog-compact')
        ? blogs.slice(0, 3).map(renderCompactBlogCard).join('')
        : blogs.slice(0, 3).map(renderBlogCard).join('');
    }

    const blogListGrid = document.getElementById('blogListGrid');
    if (blogListGrid) {
      const catBar = document.getElementById('blogCatFilters');
      let selectedCat = 'all';
      const cats = ['all', ...Array.from(new Set(blogs.map((b) => b.category).filter(Boolean)))];
      function drawBlogs() {
        const list = selectedCat === 'all' ? blogs : blogs.filter((b) => b.category === selectedCat);
        blogListGrid.innerHTML = list.length ? list.map(renderBlogCard).join('') : `<p style="color:var(--quiet);">No published articles yet.</p>`;
      }
      if (catBar) {
        catBar.innerHTML = cats.map((c) => `<button type="button" class="btn btn-sm ${c === 'all' ? 'btn-primary' : 'btn-outline'}" data-blog-cat="${esc(c)}">${c === 'all' ? 'All Blogs' : esc(c)}</button>`).join('');
        catBar.querySelectorAll('[data-blog-cat]').forEach((b) => {
          b.addEventListener('click', () => {
            selectedCat = b.getAttribute('data-blog-cat');
            catBar.querySelectorAll('[data-blog-cat]').forEach((x) => { x.classList.toggle('btn-primary', x === b); x.classList.toggle('btn-outline', x !== b); });
            drawBlogs();
          });
        });
      }
      drawBlogs();
    }

    const postRoot = document.getElementById('blogPostRoot');
    if (postRoot && blogs.length) {
      const slug = postRoot.getAttribute('data-static-slug') || new URLSearchParams(window.location.search).get('slug');
      const post = (slug && blogs.find((b) => b.slug === slug)) || blogs[0];
      if (!post) return;
      document.title = post.meta_title || `${post.title} | MG. Pack`;
      const crumb = document.getElementById('blogPostBreadcrumb');
      if (crumb) crumb.textContent = post.title;
      const others = blogs.filter((b) => b.slug !== post.slug).slice(0, 3);
      postRoot.innerHTML = `
        <article>
          <div style="margin-bottom:24px;">
            <div class="blog-meta">${esc(post.category)} · ${formatAuDate(post.published_at)} · ${post.reading_minutes || 4} min read · By ${esc(post.author_name || 'MG. Pack Team')}</div>
            <h1 style="font-size:clamp(1.9rem, 3.2vw, 2.7rem); margin-bottom:14px;">${esc(post.title)}</h1>
            <p style="font-size:17px; color:var(--quiet); max-width:740px;">${esc(post.excerpt)}</p>
          </div>
          ${post.cover_image_url ? `<div style="margin-bottom:28px; border-radius:8px; overflow:hidden; border:1px solid var(--rule);"><img src="${resolveAsset(post.cover_image_url)}" alt="${esc(post.title)}" style="width:100%; max-height:460px; object-fit:cover;"/></div>` : ''}
          <div class="article-prose">${post.content_html}</div>
          <div style="margin-top:36px; padding:24px; background:var(--mint-soft); border:1px solid var(--rule); border-left:4px solid var(--emerald); border-radius:6px; display:flex; align-items:center; justify-content:space-between; gap:18px; flex-wrap:wrap;">
            <div>
              <strong style="display:block; font-size:16px; color:var(--emerald);">Need wholesale packaging pricing for your Melbourne venue?</strong>
              <span style="font-size:14px; color:var(--quiet);">Call <a href="tel:${esc(cfg.phoneRaw)}" style="font-weight:700; color:var(--emerald);">${esc(cfg.phoneDisplay)}</a> or submit your supply list online.</span>
            </div>
            <a class="btn btn-primary btn-sm" href="../request-a-quote.html">Request a Quote →</a>
          </div>
        </article>
        ${others.length ? `<div style="margin-top:52px; padding-top:36px; border-top:1px solid var(--rule);"><h2 style="font-size:24px; margin-bottom:18px;">More from MG. Pack Blogs</h2><div class="blog-grid">${others.map(renderBlogCard).join('')}</div></div>` : ''}`;
    }
  }

  // ---------- 9. LIVE SUPABASE HYDRATION (ALL TABLES IN PARALLEL) ----------
  async function hydrateFromSupabase() {
    const [settingsRows, catRows, productRows, faqRows, indRows, blogRows, heroRows] = await Promise.all([
      sbFetch('mgpack_site_settings?id=eq.1&select=*'),
      sbFetch('mgpack_categories?is_active=eq.true&order=sort_order.asc,id.asc&select=*'),
      sbFetch('mgpack_products?is_active=eq.true&order=sort_order.asc,id.asc&select=*'),
      sbFetch('mgpack_faqs?is_active=eq.true&order=sort_order.asc,id.asc&select=*'),
      sbFetch('mgpack_industry_pages?select=*'),
      sbFetch('mgpack_blogs?is_published=eq.true&order=published_at.desc&select=*'),
      sbFetch('mgpack_hero_media?is_active=eq.true&order=sort_order.asc,id.asc&select=*')
    ]);

    if (Array.isArray(settingsRows) && settingsRows[0]) applySiteSettings(settingsRows[0]);
    if (Array.isArray(catRows) && catRows.length) categories = catRows.map(mapDbCategory);
    if (Array.isArray(productRows) && productRows.length) products = productRows.map(mapDbProduct);
    if (Array.isArray(faqRows) && faqRows.length) faqs = faqRows;
    if (Array.isArray(indRows) && indRows.length) industries = indRows;
    if (Array.isArray(blogRows)) blogs = blogRows;

    renderDynamicCategories();
    renderAllProductGrids();
    renderDynamicFaqs();
    renderBlogViews();
    const useWarmHero = window.MGPACK_USE_WARM_MEDIA && window.MGPACK_WARM_THEME_MEDIA && Array.isArray(window.MGPACK_WARM_THEME_MEDIA.hero);
    if (!useWarmHero && Array.isArray(heroRows) && heroRows.length) mountHeroSlider(heroRows);
  }

  // ---------- 10. PREDICTIVE SEARCH, MEGA MENU & HERO CAROUSEL ----------
  function initHeaderSearch() {
    document.querySelectorAll('[data-site-search]').forEach((form) => {
      const input = form.querySelector('input[type="search"]');
      const dropdown = form.querySelector('.search-dropdown');
      if (!input || !dropdown) return;
      function updateDropdown() {
        const q = input.value.trim().toLowerCase();
        if (q.length < 2) { dropdown.classList.remove('is-open'); return; }
        const matches = products.filter((p) =>
          [p.sku, p.name, p.categoryName, p.sizeCapacity, p.recommendedUsage, p.summary, ...p.badges].join(' ').toLowerCase().includes(q)
        ).slice(0, 5);
        dropdown.innerHTML = matches.length
          ? matches.map((p) => `
            <div class="search-result-item">
              <img class="search-result-thumb" src="${resolveAsset(p.image)}" alt=""/>
              <div>
                <a class="search-result-title" href="${categoryHref(p.category)}">${esc(p.name)}</a>
                <div class="search-result-meta"><span class="sku-badge" style="padding:1px 6px; font-size:10.5px;">${esc(p.sku)}</span> · ${esc(p.sizeCapacity || p.dimensions)}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-quick-add="${esc(p.sku)}">+ Quote</button>
            </div>`).join('') + `<div class="search-dropdown-foot"><span>Need another size?</span><a href="${ROOT}products/index.html?q=${encodeURIComponent(input.value)}" style="color:var(--emerald); font-weight:700;">View all results →</a></div>`
          : `<div style="padding:14px; font-size:13.5px; color:var(--quiet);">No SKU match for "<strong>${esc(input.value)}</strong>". <a href="${ROOT}request-a-quote.html" style="color:var(--emerald); font-weight:700; text-decoration:underline;">Enquire for custom specs →</a></div>`;
        dropdown.classList.add('is-open');
      }
      input.addEventListener('input', updateDropdown);
      input.addEventListener('focus', updateDropdown);
      form.addEventListener('submit', (e) => { e.preventDefault(); window.location.href = `${ROOT}products/index.html?q=${encodeURIComponent(input.value.trim())}`; });
      document.addEventListener('click', (e) => { if (!form.contains(e.target)) dropdown.classList.remove('is-open'); });
    });
  }

  function bindMegaMenuCats() {
    const megaCats = document.querySelectorAll('[data-mega-cat]');
    const megaTitle = document.getElementById('megaMidTitle');
    const megaDesc = document.getElementById('megaMidDesc');
    const megaSubs = document.getElementById('megaMidSubs');
    const megaCta = document.getElementById('megaMidCta');
    function setMegaCat(slug) {
      const c = categories.find((x) => x.slug === slug) || categories[0];
      if (!c || !megaTitle) return;
      megaCats.forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-mega-cat') === c.slug));
      megaTitle.textContent = c.name;
      megaDesc.textContent = c.shortDesc;
      const catProds = products.filter((p) => p.category === c.slug).slice(0, 4);
      megaSubs.innerHTML = catProds.length
        ? catProds.map((p) => `<a class="mega-sub-link" href="${categoryHref(c.slug)}"><span>${esc(p.name.slice(0, 36))}</span><span>→</span></a>`).join('')
        : `<a class="mega-sub-link" href="${categoryHref(c.slug)}"><span>Browse ${esc(c.name)}</span><span>→</span></a>`;
      megaCta.setAttribute('href', categoryHref(c.slug));
      megaCta.textContent = `View all ${c.name} →`;
    }
    megaCats.forEach((b) => {
      b.onmouseenter = () => setMegaCat(b.getAttribute('data-mega-cat'));
      b.onfocus = () => setMegaCat(b.getAttribute('data-mega-cat'));
      b.onclick = () => { window.location.href = categoryHref(b.getAttribute('data-mega-cat')); };
    });
    if (megaCats.length) setMegaCat(megaCats[0].getAttribute('data-mega-cat'));
  }

  function initNavigation() {
    const header = document.querySelector('.site-header');
    window.addEventListener('scroll', () => header?.classList.toggle('is-scrolled', window.scrollY > 36), { passive: true });
    const navItems = document.querySelectorAll('.nav-item[data-has-menu]');
    navItems.forEach((item) => {
      const trigger = item.querySelector('.nav-link');
      trigger?.addEventListener('click', (e) => {
        e.preventDefault();
        const isOpen = item.classList.contains('is-open');
        navItems.forEach((n) => { n.classList.remove('is-open'); n.querySelector('.nav-link')?.setAttribute('aria-expanded', 'false'); });
        if (!isOpen) { item.classList.add('is-open'); trigger.setAttribute('aria-expanded', 'true'); }
      });
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.nav-item[data-has-menu]')) navItems.forEach((n) => n.classList.remove('is-open')); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        navItems.forEach((n) => n.classList.remove('is-open'));
        closeQuoteDrawer();
        document.getElementById('mobileDrawer')?.classList.remove('is-open');
        document.getElementById('headerSearchBar')?.classList.remove('is-open');
      }
    });
    const searchBar = document.getElementById('headerSearchBar');
    document.getElementById('toggleSearchBarBtn')?.addEventListener('click', () => {
      if (!searchBar) return;
      const open = searchBar.classList.toggle('is-open');
      document.getElementById('toggleSearchBarBtn')?.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) setTimeout(() => document.getElementById('headerSearchInput')?.focus(), 40);
    });
    document.getElementById('closeSearchBarBtn')?.addEventListener('click', () => {
      searchBar?.classList.remove('is-open');
      document.getElementById('toggleSearchBarBtn')?.setAttribute('aria-expanded', 'false');
    });
    bindMegaMenuCats();
    const mobileDrawer = document.getElementById('mobileDrawer');
    const mobileProdToggle = document.getElementById('mobileProductsToggle');
    const mobileProdPanel = document.getElementById('mobileProductsPanel');
    mobileProdToggle?.addEventListener('click', () => {
      if (!mobileProdPanel) return;
      const open = mobileProdPanel.classList.toggle('is-open');
      mobileProdToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.getElementById('openMobileMenu')?.addEventListener('click', () => mobileDrawer?.classList.add('is-open'));
    document.getElementById('closeMobileMenu')?.addEventListener('click', () => {
      mobileDrawer?.classList.remove('is-open');
      if (mobileProdPanel) mobileProdPanel.classList.remove('is-open');
      if (mobileProdToggle) mobileProdToggle.setAttribute('aria-expanded', 'false');
    });
  }

  let heroTimer = null;
  function mountHeroSlider(slidesData) {
    const track = document.getElementById('heroBannerTrack');
    const dotsWrap = document.getElementById('heroBannerDots');
    const capLink = document.getElementById('heroFloatCaption');
    const capTop = document.getElementById('heroCapTop');
    const capBold = document.getElementById('heroCapBold');
    const prevBtn = document.getElementById('heroPrevBtn');
    const nextBtn = document.getElementById('heroNextBtn');
    const pauseBtn = document.getElementById('heroPauseBtn');
    if (!track || !slidesData || !slidesData.length) return;
    clearInterval(heroTimer);
    track.innerHTML = slidesData.map((s, i) => {
      const src = resolveAsset(s.media_url);
      return (s.media_type === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(src))
        ? `<div class="hero-banner-slide${i === 0 ? ' is-active' : ''}"><video src="${esc(src)}" autoplay muted loop playsinline preload="metadata"></video></div>`
        : `<div class="hero-banner-slide${i === 0 ? ' is-active' : ''}"><img src="${esc(src)}" alt="${esc(s.alt_text || 'MG. Pack')}" ${i === 0 ? 'fetchpriority="high"' : 'fetchpriority="low"'}/></div>`;
    }).join('');
    if (dotsWrap) dotsWrap.innerHTML = slidesData.map((_, i) => `<button type="button" class="hero-banner-dot ${i === 0 ? 'is-active' : ''}" data-hero-idx="${i}" aria-label="Slide ${i + 1}"></button>`).join('');
    let idx = 0, paused = false;
    function resetTimer() {
      clearInterval(heroTimer);
      if (slidesData.length > 1) {
        heroTimer = setInterval(() => { if (!paused) goTo(idx + 1, false); }, 5500);
      }
    }
    function goTo(n, userInitiated) {
      idx = (n + slidesData.length) % slidesData.length;
      track.querySelectorAll('.hero-banner-slide').forEach((sl, i) => sl.classList.toggle('is-active', i === idx));
      const cur = slidesData[idx];
      if (capTop) capTop.textContent = cur.caption_top || 'Behind every great meal,';
      if (capBold) capBold.textContent = cur.caption_bold || 'the right essentials.';
      if (capLink) capLink.setAttribute('href', resolveAsset(cur.link_url || 'products/index.html'));
      dotsWrap?.querySelectorAll('.hero-banner-dot').forEach((d, i) => d.classList.toggle('is-active', i === idx));
      track.querySelectorAll('video').forEach((v, i) => { if (i === idx) v.play().catch(() => {}); else v.pause(); });
      if (userInitiated) resetTimer();
    }
    dotsWrap?.querySelectorAll('.hero-banner-dot').forEach((d) => d.addEventListener('click', () => goTo(Number(d.dataset.heroIdx), true)));
    if (prevBtn) prevBtn.onclick = () => goTo(idx - 1, true);
    if (nextBtn) nextBtn.onclick = () => goTo(idx + 1, true);
    if (pauseBtn) { pauseBtn.textContent = 'Pause'; pauseBtn.onclick = () => { paused = !paused; pauseBtn.textContent = paused ? 'Play' : 'Pause'; }; }
    goTo(0, false);
    resetTimer();
  }
  function initHeroCarousel() {
    if (!document.getElementById('heroBannerTrack')) return;
    const warmHero = window.MGPACK_USE_WARM_MEDIA && window.MGPACK_WARM_THEME_MEDIA && Array.isArray(window.MGPACK_WARM_THEME_MEDIA.hero)
      ? window.MGPACK_WARM_THEME_MEDIA.hero
      : null;
    mountHeroSlider(warmHero || [
      { media_type: 'image', media_url: 'assets/images/warm-hero-maison.jpg', caption_top: 'Behind every great meal,', caption_bold: 'the right essentials.', link_url: 'products/index.html' },
      { media_type: 'image', media_url: 'assets/images/warm-maison-atelier.jpg', caption_top: 'Curated for service,', caption_bold: 'built without compromise.', link_url: 'about.html' },
      { media_type: 'image', media_url: 'assets/images/warm-cat-containers.jpg', caption_top: 'Leak-resistant & stackable,', caption_bold: '500ml to 1000ml containers.', link_url: 'products/plastic-containers.html' },
      { media_type: 'image', media_url: 'assets/images/warm-cat-foil.jpg', caption_top: 'Oven-ready performance,', caption_bold: 'heavy-duty foil & trays.', link_url: 'products/aluminum-foil-trays.html' }
    ]);
  }

  // ---------- 11. ENQUIRY FORMS & IN-DRAWER QUOTE FORM ----------
  function initEnquiryForms() {
    const quoteMsgField = document.getElementById('quoteMessageField');
    quoteMsgField?.addEventListener('input', () => { quoteMsgField.dataset.userEdited = '1'; });

    document.querySelectorAll('form[data-mgpack-form]').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const statusEl = form.querySelector('.form-status');
        const submitBtn = form.querySelector('button[type="submit"]');
        const fd = new FormData(form);
        const honey = fd.get('company_website');
        fd.delete('company_website');
        if (typeof honey === 'string' && honey.trim() !== '') { if (statusEl) { statusEl.className = 'form-status is-success'; statusEl.textContent = 'Thank you.'; } form.reset(); return; }

        const catsArr = fd.getAll('categories').map(String);
        const otherSpec = String(fd.get('other_category') || '').trim();
        const catsText = catsArr.map((c) => (c === 'Other' && otherSpec ? `Other (${otherSpec})` : c)).join(', ');

        const payload = {
          name: String(fd.get('name') || '').trim(),
          business: String(fd.get('business') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          categories: catsText || 'General Packaging Enquiry',
          message: String(fd.get('message') || '').trim()
        };
        if (!payload.name || !payload.business || !payload.email || payload.message.length < 10) {
          if (statusEl) { statusEl.className = 'form-status is-error'; statusEl.textContent = 'Please complete your name, business name, email, and requirements (at least 10 characters).'; }
          return;
        }
        const origLabel = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending enquiry…'; }
        let delivered = false;
        try {
          const sbRes = await fetch(`${cfg.supabaseUrl}/rest/v1/mgpack_enquiries`, {
            method: 'POST', headers: { apikey: cfg.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({ ...payload, source_page: window.location.href })
          });
          if (sbRes.ok) delivered = true;
        } catch (_) {}
        try {
          const fsRes = await fetch(cfg.staticFormEndpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ _subject: `MG. Pack Enquiry — ${payload.business}`, _template: 'table', _captcha: 'false', ...payload, source_page: window.location.href })
          });
          if (fsRes.ok) delivered = true;
        } catch (_) {}
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origLabel; }
        if (delivered) {
          pushDataLayer({ event: 'generate_lead', form_name: form.getAttribute('data-mgpack-form') || 'enquiry', categories: payload.categories });
          if (statusEl) { statusEl.className = 'form-status is-success'; statusEl.innerHTML = `<strong>Enquiry received.</strong> Thank you, ${esc(payload.name)}. Our Melbourne team has logged your request for <strong>${esc(payload.business)}</strong>.`; }
          form.reset();
        } else if (statusEl) {
          statusEl.className = 'form-status is-error';
          statusEl.innerHTML = `Could not reach server. Call <strong>${esc(cfg.phoneDisplay)}</strong> or email <strong>${esc(cfg.email)}</strong>.`;
        }
      });
    });

    const drawerForm = document.getElementById('drawerQuoteForm');
    drawerForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const statusEl = document.getElementById('drawerFormStatus');
      const submitBtn = document.getElementById('drawerSubmitBtn');
      const fd = new FormData(drawerForm);
      const items = loadQuote();
      const name = String(fd.get('name') || '').trim();
      const business = String(fd.get('business') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const phone = String(fd.get('phone') || '').trim();
      const notes = String(fd.get('notes') || '').trim();
      if (!name || !business || !email) { if (statusEl) { statusEl.className = 'form-status is-error'; statusEl.textContent = 'Please enter your name, business name, and email address.'; } return; }
      const cats = Array.from(new Set(items.map((i) => i.categoryName))).join(', ') || 'Quote List Enquiry';
      const message = [buildQuoteSummaryText(items), notes ? `\nNotes / Suburb: ${notes}` : ''].filter(Boolean).join('\n').trim() || 'Quote request from side drawer.';
      const payload = { name, business, email, phone, categories: cats, message };
      const orig = submitBtn.textContent; submitBtn.disabled = true; submitBtn.textContent = 'Submitting quote…';
      let delivered = false;
      try {
        const sbRes = await fetch(`${cfg.supabaseUrl}/rest/v1/mgpack_enquiries`, {
          method: 'POST', headers: { apikey: cfg.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ ...payload, source_page: window.location.href + ' (Quote Drawer)' })
        });
        if (sbRes.ok) delivered = true;
      } catch (_) {}
      try {
        const fsRes = await fetch(cfg.staticFormEndpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ _subject: `MG. Pack Quote — ${business}`, _template: 'table', _captcha: 'false', ...payload, source_page: window.location.href })
        });
        if (fsRes.ok) delivered = true;
      } catch (_) {}
      submitBtn.disabled = false; submitBtn.textContent = orig;
      if (delivered) {
        pushDataLayer({ event: 'generate_lead', form_name: 'quote_drawer', categories: cats, items_count: items.length });
        if (statusEl) { statusEl.className = 'form-status is-success'; statusEl.innerHTML = `<strong>Quote submitted!</strong> Thank you, ${esc(name)}. Your ${items.length}-item quote for <strong>${esc(business)}</strong> has been received.`; }
        drawerForm.reset(); saveQuote([]); showToast('Quote request submitted!');
      } else if (statusEl) {
        statusEl.className = 'form-status is-error';
        statusEl.innerHTML = `Connection issue. Please send via <a href="${buildWhatsAppUrl()}" target="_blank" rel="noopener" style="text-decoration:underline; font-weight:700;">WhatsApp</a>.`;
      }
    });
  }

  // ---------- 12. COOKIE CONSENT ----------
  function initCookieConsent() {
    const banner = document.getElementById('cookieBanner');
    if (!banner) return;
    function readCookie() {
      const prefix = `${CONSENT_COOKIE}=`;
      const entry = document.cookie.split('; ').find((c) => c.startsWith(prefix));
      try { return entry ? JSON.parse(decodeURIComponent(entry.slice(prefix.length))) : null; } catch (_) { return null; }
    }
    function writeConsent(cats) {
      document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify({ categories: cats, updatedAt: Date.now() }))}; path=/; max-age=31536000; SameSite=Lax`;
      window.gtag = window.gtag || function () { (window.dataLayer = window.dataLayer || []).push(arguments); };
      window.gtag('consent', 'update', {
        analytics_storage: cats.includes('analytics') ? 'granted' : 'denied',
        ad_storage: cats.includes('marketing') ? 'granted' : 'denied',
        ad_user_data: cats.includes('marketing') ? 'granted' : 'denied',
        ad_personalization: cats.includes('marketing') ? 'granted' : 'denied'
      });
      banner.classList.remove('is-open');
    }
    if (!readCookie()) banner.classList.add('is-open');
    banner.querySelector('[data-cc-accept]')?.addEventListener('click', () => writeConsent(['necessary', 'analytics', 'marketing']));
    banner.querySelector('[data-cc-reject]')?.addEventListener('click', () => writeConsent(['necessary']));
    const choicesBox = banner.querySelector('.cookie-choices');
    const customBtn = banner.querySelector('[data-cc-custom]');
    const saveBtn = banner.querySelector('[data-cc-save]');
    customBtn?.addEventListener('click', () => { choicesBox?.classList.add('is-open'); customBtn.style.display = 'none'; if (saveBtn) saveBtn.style.display = 'inline-flex'; });
    saveBtn?.addEventListener('click', () => {
      const cats = ['necessary'];
      if (banner.querySelector('#ccAnalytics')?.checked) cats.push('analytics');
      if (banner.querySelector('#ccMarketing')?.checked) cats.push('marketing');
      writeConsent(cats);
    });
    document.querySelectorAll('[data-open-cookie-settings]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); banner.classList.add('is-open'); choicesBox?.classList.add('is-open'); }));
  }

  // ---------- 13. GLOBAL DELEGATION (RAILS, PACK BUILDER, DRAWER, QUOTE) ----------
  document.addEventListener('click', (e) => {
    const railBtn = e.target.closest('[data-scroll-rail]');
    if (railBtn) {
      const target = document.getElementById(railBtn.getAttribute('data-scroll-rail'));
      const dir = Number(railBtn.getAttribute('data-scroll-dir')) || 1;
      if (target) target.scrollBy({ left: dir * 340, behavior: 'smooth' });
      return;
    }
    const packCat = e.target.closest('[data-pack-cat]');
    if (packCat) { packCatFilter = packCat.getAttribute('data-pack-cat'); renderIndustryPackBuilder(); return; }
    if (e.target.closest('#btnAddCustomPack')) {
      if (!packSelections.size) return;
      packSelections.forEach((it) => addToQuote(it.sku, it.uom, it.qty));
      showToast(`Added ${packSelections.size} custom pack item(s) to Quote List`);
      openQuoteDrawer();
      return;
    }
    if (e.target.closest('#btnClearCustomPack')) { packSelections.clear(); renderIndustryPackBuilder(); return; }

    const addBtn = e.target.closest('[data-add-sku]');
    if (addBtn) {
      const sku = addBtn.getAttribute('data-add-sku');
      const card = addBtn.closest('[data-sku-card]');
      addToQuote(sku, card?.querySelector(`[data-uom-for="${sku}"]`)?.value, card?.querySelector(`[data-qty-for="${sku}"]`)?.value || 1);
      return;
    }
    const quickAdd = e.target.closest('[data-quick-add]');
    if (quickAdd) { e.preventDefault(); addToQuote(quickAdd.getAttribute('data-quick-add'), null, 1); return; }
    const bundleBtn = e.target.closest('[data-add-bundle]');
    if (bundleBtn) { addBundleToQuote(bundleBtn.getAttribute('data-add-bundle')); return; }
    const cardStep = e.target.closest('[data-card-step]');
    if (cardStep) {
      const input = cardStep.closest('.qty-stepper')?.querySelector('input');
      if (input) input.value = String(Math.max(1, (parseInt(input.value, 10) || 1) + parseInt(cardStep.getAttribute('data-card-step'), 10)));
      return;
    }
    const rm = e.target.closest('[data-remove-quote]');
    if (rm) { removeQuoteItem(parseInt(rm.getAttribute('data-remove-quote'), 10)); return; }
    const qd = e.target.closest('[data-quote-delta]');
    if (qd) { updateQuoteQty(parseInt(qd.getAttribute('data-quote-idx'), 10), parseInt(qd.getAttribute('data-quote-delta'), 10)); return; }
    if (e.target.closest('#clearQuoteAllBtn')) { saveQuote([]); showToast('Quote list cleared'); return; }
    if (e.target.closest('#drawerNextStepBtn')) {
      const statusEl = document.getElementById('drawerFormStatus');
      if (statusEl) { statusEl.className = 'form-status'; statusEl.textContent = ''; }
      setDrawerStep(2); document.getElementById('drawerName')?.focus(); return;
    }
    if (e.target.closest('#drawerBackStepBtn')) { setDrawerStep(1); return; }
    if (e.target.closest('[data-open-quote-drawer]')) { openQuoteDrawer(); return; }
    if (e.target.closest('[data-close-quote-drawer]') || e.target.id === 'quoteDrawerBackdrop') closeQuoteDrawer();
  });

  document.addEventListener('change', (e) => {
    const chk = e.target.closest('[data-pack-check]');
    if (chk) {
      const sku = chk.getAttribute('data-pack-check');
      const card = chk.closest('[data-pack-sku]');
      const uom = card?.querySelector(`[data-pack-uom="${sku}"]`)?.value || 'Carton';
      const qty = Math.max(1, parseInt(card?.querySelector(`[data-pack-qty="${sku}"]`)?.value, 10) || 1);
      if (chk.checked) { packSelections.set(sku, { sku, uom, qty }); card?.classList.add('is-picked'); }
      else { packSelections.delete(sku); card?.classList.remove('is-picked'); }
      const lblSpan = chk.parentElement?.querySelector('span');
      if (lblSpan) lblSpan.textContent = chk.checked ? 'In Your Pack' : 'Select for Pack';
      updatePackSummaryBar();
      return;
    }
    const puom = e.target.closest('[data-pack-uom]');
    if (puom) { const sku = puom.getAttribute('data-pack-uom'); if (packSelections.has(sku)) packSelections.get(sku).uom = puom.value; return; }
    const pqty = e.target.closest('[data-pack-qty]');
    if (pqty) { const sku = pqty.getAttribute('data-pack-qty'); if (packSelections.has(sku)) packSelections.get(sku).qty = Math.max(1, parseInt(pqty.value, 10) || 1); }
  });

  // ---------- 14. WebMCP BROWSER AGENT TOOLS (navigator.modelContext / document.modelContext) ----------
  let webMcpRegistered = false;
  function initWebMcpTools() {
    if (webMcpRegistered) return;
    const mc = (typeof navigator !== 'undefined' && navigator.modelContext && typeof navigator.modelContext.registerTool === 'function')
      ? navigator.modelContext
      : (typeof document !== 'undefined' && document.modelContext && typeof document.modelContext.registerTool === 'function')
        ? document.modelContext
        : null;
    if (!mc) return;
    webMcpRegistered = true;

    const webMcpTools = [
      {
        name: 'search_products',
        description: 'Search MG. Pack Melbourne wholesale hospitality packaging catalogue by keyword, SKU, container capacity, or category slug. Returns matching SKUs with specifications, carton UOMs, and indicative AUD wholesale carton pricing.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search keyword such as "750ml", "nitrile", "foil", "cling wrap", or an exact SKU.' },
            category: { type: 'string', description: 'Optional category slug: plastic-containers, aluminum-foil-trays, food-handling-gloves, or cling-wrap.' }
          }
        },
        execute: async (args) => {
          const q = String((args && args.query) || '').trim().toLowerCase();
          const cat = String((args && args.category) || '').trim().toLowerCase();
          const matches = products.filter((p) => {
            const catOk = !cat || cat === 'all' || p.category.toLowerCase() === cat;
            const qOk = !q || [p.sku, p.name, p.categoryName, p.sizeCapacity, p.recommendedUsage, p.material, p.summary].join(' ').toLowerCase().includes(q);
            return catOk && qOk;
          }).map((p) => ({
            sku: p.sku,
            name: p.name,
            category: p.categoryName,
            category_slug: p.category,
            size_capacity: p.sizeCapacity || p.dimensions,
            recommended_usage: p.recommendedUsage || p.summary,
            uoms: p.uoms,
            indicative_carton_price_aud_ex_gst: getGuidePrice(p),
            currency: 'AUD',
            url: `${cfg.domain || 'https://mgpack.com.au'}/${categoryHref(p.category).replace(/^\.\.\//, '')}`
          }));
          return { content: [{ type: 'text', text: JSON.stringify({ count: matches.length, currency: 'AUD', pricing_note: 'Indicative Melbourne wholesale carton guide pricing (ex GST). Volume discounts confirmed via quote.', products: matches }) }] };
        }
      },
      {
        name: 'get_categories',
        description: 'List all active MG. Pack wholesale hospitality packaging categories with descriptions and URLs.',
        inputSchema: { type: 'object', properties: {} },
        execute: async () => {
          const list = categories.map((c) => ({
            slug: c.slug,
            name: c.name,
            tag: c.tag,
            description: c.shortDesc,
            url: `${cfg.domain || 'https://mgpack.com.au'}/${categoryHref(c.slug).replace(/^\.\.\//, '')}`
          }));
          return { content: [{ type: 'text', text: JSON.stringify({ categories: list }) }] };
        }
      },
      {
        name: 'add_to_quote_list',
        description: 'Add a wholesale packaging SKU to the user Quote List for Melbourne trade pricing.',
        inputSchema: {
          type: 'object',
          properties: {
            sku: { type: 'string', description: 'Exact MG. Pack SKU code (e.g. MGP-PP-750R, MGP-AF-44150, MGP-FG-NITM, MGP-CW-45600).' },
            qty: { type: 'integer', description: 'Number of cartons or packs (minimum 1).', minimum: 1 },
            uom: { type: 'string', description: 'Optional unit of measure (defaults to standard wholesale carton).' }
          },
          required: ['sku']
        },
        execute: async (args) => {
          const sku = String((args && args.sku) || '').trim().toUpperCase();
          const qty = Math.max(1, parseInt((args && args.qty) || 1, 10) || 1);
          const prod = products.find((p) => p.sku.toUpperCase() === sku);
          if (!prod) return { content: [{ type: 'text', text: JSON.stringify({ ok: false, error: `SKU not found: ${sku}` }) }] };
          addToQuote(prod.sku, (args && args.uom) || prod.uoms[0], qty);
          return { content: [{ type: 'text', text: JSON.stringify({ ok: true, added: { sku: prod.sku, name: prod.name, qty, uom: (args && args.uom) || prod.uoms[0] }, quote_list: loadQuote() }) }] };
        }
      },
      {
        name: 'get_quote_list',
        description: 'Retrieve the current items in the MG. Pack Quote List along with a formatted wholesale summary.',
        inputSchema: { type: 'object', properties: {} },
        execute: async () => {
          const items = loadQuote();
          return { content: [{ type: 'text', text: JSON.stringify({ count: items.length, items, summary: buildQuoteSummaryText(items), contact: { phone: cfg.phoneDisplay, email: cfg.email, address: cfg.address.full } }) }] };
        }
      },
      {
        name: 'submit_quote_enquiry',
        description: 'Submit a wholesale packaging quote enquiry to MG. Pack Melbourne (saves to trade enquiry inbox and sends email confirmation).',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Full name of buyer or venue manager.' },
            business: { type: 'string', description: 'Restaurant, café, or catering business name.' },
            email: { type: 'string', description: 'Contact email address.' },
            phone: { type: 'string', description: 'Optional Australian phone number.' },
            categories: { type: 'string', description: 'Comma-separated packaging categories needed.' },
            message: { type: 'string', description: 'Requested SKUs, carton quantities, and Melbourne delivery suburb (min 10 characters).' }
          },
          required: ['name', 'business', 'email', 'message']
        },
        execute: async (args) => {
          const payload = {
            name: String((args && args.name) || '').trim(),
            business: String((args && args.business) || '').trim(),
            email: String((args && args.email) || '').trim(),
            phone: String((args && args.phone) || '').trim(),
            categories: String((args && args.categories) || 'WebMCP Agent Quote Enquiry').trim(),
            message: String((args && args.message) || '').trim()
          };
          if (!payload.name || !payload.business || !payload.email || payload.message.length < 10) {
            return { content: [{ type: 'text', text: JSON.stringify({ ok: false, error: 'Missing required fields: name, business, email, and message (min 10 chars).' }) }] };
          }
          let ok = false;
          try {
            const res = await fetch(`${cfg.supabaseUrl}/rest/v1/mgpack_enquiries`, {
              method: 'POST', headers: { apikey: cfg.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
              body: JSON.stringify({ ...payload, source_page: window.location.href + ' (WebMCP)' })
            });
            if (res.ok) ok = true;
          } catch (_) {}
          return { content: [{ type: 'text', text: JSON.stringify({ ok, business: payload.business, contact_phone: cfg.phoneDisplay, contact_email: cfg.email }) }] };
        }
      }
    ];

    webMcpTools.forEach((tool) => {
      try { mc.registerTool(tool); } catch (_) {}
    });
  }

  // Register WebMCP tools as early as possible on script load and again safely on DOMContentLoaded
  try { initWebMcpTools(); } catch (_) {}

  document.addEventListener('DOMContentLoaded', () => {
    const qd = document.getElementById('quoteDrawer');
    if (qd && !qd.classList.contains('is-open')) { qd.inert = true; qd.setAttribute('aria-hidden', 'true'); }
    try { initWebMcpTools(); } catch (_) {}
    renderDynamicCategories();
    renderAllProductGrids();
    initCataloguePage();
    initHeaderSearch();
    initNavigation();
    initHeroCarousel();
    initEnquiryForms();
    initCookieConsent();
    renderSocialLinks();
    updateQuoteUI();
    hydrateFromSupabase();
  });
})();

/* ==========================================================================
   MG. Pack Interactive & Live Supabase Frontend Engine
   - Live sync from Supabase: Site Settings (Phone/Address/Email), Products, Blogs
   - Persistent Quote List & Slide-out Drawer
   - Predictive Product / SKU Search
   - Viewport-Fitted 3-Column Mega Menu & Mobile Drawer
   - Dynamic Blog Listing & Blog Article Reader
   - Retained packaging_enquiries Form + Supabase Enquiries Log + GTM-P239HW3R
   - Retained Cookie Consent Mode v2 (cc_cookie)
   ========================================================================== */
(function () {
  'use strict';

  const QUOTE_KEY = 'mgpack_quote_v1';
  const CONSENT_COOKIE = 'cc_cookie';
  const cfg = window.MGPACK_CONFIG || {};
  const categories = window.MGPACK_CATEGORIES || [];
  const bundles = window.MGPACK_BUNDLES || {};

  let products = Array.isArray(window.MGPACK_PRODUCTS) ? [...window.MGPACK_PRODUCTS] : [];
  let blogs = [];

  const ROOT = document.documentElement.getAttribute('data-root') || '';
  const resolveAsset = (p) => {
    if (!p) return ROOT + 'assets/images/hero-emerald-packaging.jpg';
    if (/^https?:\/\//i.test(p) || p.startsWith('data:')) return p;
    return ROOT + p.replace(/^\/+/, '');
  };

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function pushDataLayer(payload) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
  }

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

  // ---------- Lightweight Supabase REST Helper (Read-only public anon / publishable key) ----------
  async function sbFetch(path, options) {
    if (!cfg.supabaseUrl || !cfg.supabaseKey) return null;
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${path}`, {
        ...options,
        headers: {
          apikey: cfg.supabaseKey,
          ...(options && options.headers ? options.headers : {})
        }
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  // ---------- Apply Live Site Settings (Phone, Address, Email, Hours) Across Entire DOM ----------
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
      regionFull: 'Victoria',
      postalCode: s.address_postcode || cfg.address.postalCode,
      country: s.address_country || cfg.address.country,
      full: s.address_full || cfg.address.full
    };

    const telHref = `tel:${cfg.phoneRaw.replace(/\s+/g, '')}`;
    const mailHref = `mailto:${cfg.email}`;
    const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cfg.address.full + ', Australia')}`;

    document.querySelectorAll('[data-bind-phone]').forEach((el) => {
      el.textContent = cfg.phoneDisplay;
      if (el.tagName === 'A') el.setAttribute('href', telHref);
    });
    document.querySelectorAll('[data-bind-phone-href]').forEach((el) => {
      el.setAttribute('href', telHref);
    });
    document.querySelectorAll('[data-bind-email]').forEach((el) => {
      el.textContent = cfg.email;
      if (el.tagName === 'A') el.setAttribute('href', mailHref);
    });
    document.querySelectorAll('[data-bind-address]').forEach((el) => {
      el.textContent = cfg.address.full;
      if (el.tagName === 'A') el.setAttribute('href', mapsHref);
    });
    document.querySelectorAll('[data-bind-hours]').forEach((el) => {
      el.textContent = cfg.tradingHours;
    });
    document.querySelectorAll('[data-bind-area]').forEach((el) => {
      el.textContent = cfg.serviceAreaNote;
    });
    updateQuoteUI();
  }

  // ---------- Map Supabase Product Row to Frontend Model ----------
  function mapDbProduct(row) {
    return {
      id: row.id,
      sku: row.sku,
      name: row.name,
      category: row.category_slug,
      categoryName: row.category_name,
      subGroup: row.sub_group || '',
      image: row.image_url || 'assets/images/hero-emerald-packaging.jpg',
      dimensions: row.dimensions || '',
      material: row.material || '',
      badges: Array.isArray(row.badges) ? row.badges : [],
      uoms: Array.isArray(row.uoms) && row.uoms.length ? row.uoms : ['Carton'],
      summary: row.summary || '',
      description: row.description || '',
      isFeatured: Boolean(row.is_featured)
    };
  }

  // ---------- Quote Store ----------
  function loadQuote() {
    try {
      const raw = localStorage.getItem(QUOTE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) { return []; }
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
  function removeQuoteItem(index) {
    const items = loadQuote();
    items.splice(index, 1);
    saveQuote(items);
  }
  function updateQuoteQty(index, delta) {
    const items = loadQuote();
    if (!items[index]) return;
    items[index].qty = Math.max(1, items[index].qty + delta);
    saveQuote(items);
  }
  function buildQuoteSummaryText(items) {
    if (!items.length) return '';
    return `Requested Supply List:\n${items.map((i) => `- [${i.sku}] ${i.name} | ${i.uom} × ${i.qty}`).join('\n')}`;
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

    // Update Slide-out Drawer
    const drawerBody = document.getElementById('quoteDrawerBody');
    const drawerWa = document.getElementById('quoteDrawerWa');
    const drawerNextBtn = document.getElementById('drawerNextStepBtn');
    const drawerCountNote = document.getElementById('drawerStep2Summary');
    if (drawerBody) {
      if (!items.length) {
        drawerBody.innerHTML = `<div style="text-align:center; padding:32px 12px;">
          <p style="font-weight:700; font-size:15.5px; margin-bottom:6px;">Your quote list is empty</p>
          <p style="font-size:13.5px; color:var(--quiet); margin-bottom:16px;">Browse containers, foil trays, gloves, or cling wrap and click <strong>Add to Quote</strong>.</p>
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
          <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
            <a class="btn btn-primary btn-sm" href="${ROOT}products/index.html">Browse Catalogue →</a>
            <button type="button" class="btn btn-outline btn-sm" data-add-bundle="restaurant-starter">+ Restaurant Starter Pack</button>
          </div>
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
                <div>
                  <span class="sku-badge">${esc(it.sku)}</span>
                  <strong style="display:block; margin-top:4px; font-size:14px;">${esc(it.name)}</strong>
                  <span style="font-size:12px; color:var(--quiet);">${esc(it.uom)}</span>
                </div>
                <div style="display:flex; align-items:center; gap:10px;">
                  <div class="qty-stepper">
                    <button type="button" data-quote-delta="-1" data-quote-idx="${idx}">−</button>
                    <input type="text" readonly value="${it.qty}"/>
                    <button type="button" data-quote-delta="1" data-quote-idx="${idx}">+</button>
                  </div>
                  <button type="button" class="drawer-remove" data-remove-quote="${idx}">Remove</button>
                </div>
              </div>`).join('')}
          </div>`;
      }
      if (quoteMsgField && items.length && !quoteMsgField.dataset.userEdited) {
        quoteMsgField.value = `${buildQuoteSummaryText(items)}\n\nMelbourne delivery suburb / notes: `;
      }
      const catNames = new Set(items.map((i) => i.categoryName.toLowerCase()));
      document.querySelectorAll('input[name="categories"]').forEach((cb) => {
        if (catNames.has(cb.value.toLowerCase())) cb.checked = true;
      });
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
    document.getElementById('quoteDrawerBackdrop')?.classList.add('is-open');
    document.getElementById('quoteDrawer')?.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }
  function closeQuoteDrawer() {
    document.getElementById('quoteDrawerBackdrop')?.classList.remove('is-open');
    document.getElementById('quoteDrawer')?.classList.remove('is-open');
    document.body.style.overflow = '';
    setDrawerStep(1);
  }

  // ---------- Render SKU Card ----------
  function renderSkuCard(prod) {
    return `
      <article class="sku-card" data-sku-card="${esc(prod.sku)}" data-cat="${esc(prod.category)}">
        <div class="sku-card-top">
          <span class="sku-badge">${esc(prod.sku)}</span>
          <span style="font-size:11.5px; font-weight:600; color:var(--gold-text);">${esc(prod.subGroup)}</span>
        </div>
        <div class="sku-card-img">
          <img src="${resolveAsset(prod.image)}" alt="${esc(prod.name)}" loading="lazy"/>
        </div>
        <div>
          <h3>${esc(prod.name)}</h3>
          <p class="sku-dims" style="margin-top:3px;">${esc(prod.dimensions)}</p>
        </div>
        <p style="font-size:13.5px; color:var(--quiet); line-height:1.5;">${esc(prod.summary)}</p>
        ${prod.badges.length ? `<div class="sku-badges">${prod.badges.map((b) => `<span class="sku-mini-tag">${esc(b)}</span>`).join('')}</div>` : ''}
        <div class="sku-controls">
          <div>
            <label class="uom-label" for="uom-${esc(prod.sku)}">Unit of Measure</label>
            <select class="uom-select" id="uom-${esc(prod.sku)}" data-uom-for="${esc(prod.sku)}">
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
      if (mode === 'featured') {
        list = products.filter((p) => p.isFeatured);
        if (list.length < 4) list = products.slice(0, 4);
        else list = list.slice(0, 4);
      } else {
        list = products.filter((p) => p.category === mode);
      }
      container.innerHTML = list.length
        ? list.map(renderSkuCard).join('')
        : `<p style="color:var(--quiet);">No products currently listed in this category.</p>`;
    });

    // Update category item counts in catalogue filter sidebar if present
    document.querySelectorAll('[data-cat-count]').forEach((el) => {
      const slug = el.getAttribute('data-cat-count');
      el.textContent = slug === 'all' ? String(products.length) : String(products.filter((p) => p.category === slug).length);
    });

    // Live-sync all Specifications / Sizing Chart tables from Supabase products!
    document.querySelectorAll('[data-spec-table]').forEach((tbody) => {
      const targetCat = tbody.getAttribute('data-spec-table');
      const rows = products.filter((p) => p.category === targetCat);
      if (!rows.length) return;
      tbody.innerHTML = rows.map((p) => `
        <tr>
          <td><span class="sku-badge">${esc(p.sku)}</span></td>
          <td>${esc(p.name)}</td>
          <td>${esc(p.dimensions || '—')}</td>
          <td>${esc(p.summary || p.material || '—')}</td>
          <td>${esc((p.uoms && p.uoms[0]) || 'Carton')}</td>
        </tr>`).join('');
    });

    if (typeof rerenderCatalogueFn === 'function') rerenderCatalogueFn();
  }

  function initCataloguePage() {
    const catGrid = document.getElementById('catalogueGrid');
    if (!catGrid) return;
    const urlParams = new URLSearchParams(window.location.search);
    let activeCat = urlParams.get('category') || 'all';
    let query = urlParams.get('q') || '';
    let sortBy = 'recommended';

    const searchInput = document.getElementById('catalogueSearch');
    const sortSelect = document.getElementById('catalogueSort');
    const countEl = document.getElementById('catalogueCount');
    if (searchInput && query) searchInput.value = query;

    function renderCatalogue() {
      const q = query.trim().toLowerCase();
      let filtered = products.filter((p) => {
        const catOk = activeCat === 'all' || p.category === activeCat;
        const qOk = !q || [p.sku, p.name, p.categoryName, p.subGroup, p.dimensions, p.material, p.summary, p.description || '', ...p.badges].join(' ').toLowerCase().includes(q);
        return catOk && qOk;
      });
      if (sortBy === 'name') filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
      if (sortBy === 'sku') filtered = [...filtered].sort((a, b) => a.sku.localeCompare(b.sku));

      if (countEl) countEl.textContent = `Showing ${filtered.length} of ${products.length} trade packaging lines`;
      catGrid.innerHTML = filtered.length
        ? filtered.map(renderSkuCard).join('')
        : `<div style="grid-column:1/-1; background:var(--white); border:1px solid var(--rule); border-radius:8px; padding:36px; text-align:center;">
            <h3 style="margin-bottom:8px;">No matching SKUs found</h3>
            <p style="color:var(--quiet); margin-bottom:14px;">Looking for a specific container size, foil width, or glove spec? Send us your list.</p>
            <a class="btn btn-primary btn-sm" href="${ROOT}request-a-quote.html">Request a Custom Quote →</a>
          </div>`;

      document.querySelectorAll('[data-filter-cat]').forEach((btn) => {
        btn.classList.toggle('is-active', btn.getAttribute('data-filter-cat') === activeCat);
      });
    }

    rerenderCatalogueFn = renderCatalogue;
    document.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => { activeCat = btn.getAttribute('data-filter-cat'); renderCatalogue(); });
    });
    searchInput?.addEventListener('input', (e) => { query = e.target.value; renderCatalogue(); });
    sortSelect?.addEventListener('change', (e) => { sortBy = e.target.value; renderCatalogue(); });
    document.querySelectorAll('[data-density]').forEach((btn) => {
      btn.addEventListener('click', () => {
        catGrid.classList.toggle('cols-3', btn.getAttribute('data-density') === '3');
        document.querySelectorAll('[data-density]').forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });
    renderCatalogue();
  }

  // ---------- Dynamic Blog Listing & Single Post Renderer ----------
  function formatAuDate(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (_) { return ''; }
  }

  function renderBlogCard(post) {
    return `
      <article class="blog-card">
        <a class="blog-card-img" href="${ROOT}blog/post.html?slug=${encodeURIComponent(post.slug)}">
          <img src="${resolveAsset(post.cover_image_url)}" alt="${esc(post.title)}" loading="lazy"/>
        </a>
        <div class="blog-card-body">
          <div class="blog-meta">${esc(post.category)} · ${formatAuDate(post.published_at)} · ${post.reading_minutes || 4} min read</div>
          <h3><a href="${ROOT}blog/post.html?slug=${encodeURIComponent(post.slug)}">${esc(post.title)}</a></h3>
          <p>${esc(post.excerpt)}</p>
          <a class="card-link" href="${ROOT}blog/post.html?slug=${encodeURIComponent(post.slug)}">Read article →</a>
        </div>
      </article>`;
  }

  function renderBlogViews() {
    // Homepage latest 3 posts
    const homeBlogGrid = document.getElementById('homeBlogGrid');
    if (homeBlogGrid && blogs.length) {
      homeBlogGrid.innerHTML = blogs.slice(0, 3).map(renderBlogCard).join('');
    }

    // Blog index page with category filter
    const blogListGrid = document.getElementById('blogListGrid');
    if (blogListGrid) {
      const catBar = document.getElementById('blogCatFilters');
      let selectedCat = 'all';
      const cats = ['all', ...Array.from(new Set(blogs.map((b) => b.category).filter(Boolean)))];
      function drawBlogs() {
        const list = selectedCat === 'all' ? blogs : blogs.filter((b) => b.category === selectedCat);
        blogListGrid.innerHTML = list.length
          ? list.map(renderBlogCard).join('')
          : `<p style="color:var(--quiet);">No published articles yet.</p>`;
      }
      if (catBar) {
        catBar.innerHTML = cats.map((c) => `<button type="button" class="btn btn-sm ${c === 'all' ? 'btn-primary' : 'btn-outline'}" data-blog-cat="${esc(c)}">${c === 'all' ? 'All Articles' : esc(c)}</button>`).join('');
        catBar.querySelectorAll('[data-blog-cat]').forEach((b) => {
          b.addEventListener('click', () => {
            selectedCat = b.getAttribute('data-blog-cat');
            catBar.querySelectorAll('[data-blog-cat]').forEach((x) => {
              x.classList.toggle('btn-primary', x === b);
              x.classList.toggle('btn-outline', x !== b);
            });
            drawBlogs();
          });
        });
      }
      drawBlogs();
    }

    // Single Blog Post Reader (blog/post.html?slug=...)
    const postRoot = document.getElementById('blogPostRoot');
    if (postRoot) {
      const slug = new URLSearchParams(window.location.search).get('slug');
      const post = (slug && blogs.find((b) => b.slug === slug)) || blogs[0];
      if (!post) {
        postRoot.innerHTML = `<div class="form-card" style="text-align:center;">
          <h1 style="font-size:26px; margin-bottom:10px;">Article not found</h1>
          <p style="color:var(--quiet); margin-bottom:18px;">This post may have been moved or unpublished.</p>
          <a class="btn btn-primary" href="index.html">Back to Blog →</a>
        </div>`;
        return;
      }
      document.title = post.meta_title || `${post.title} | MG. Pack`;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc && (post.meta_description || post.excerpt)) metaDesc.setAttribute('content', post.meta_description || post.excerpt);
      const crumb = document.getElementById('blogPostBreadcrumb');
      if (crumb) crumb.textContent = post.title;

      // Inject live BlogPosting JSON-LD for SEO/AEO
      const ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.meta_description || post.excerpt,
        image: resolveAsset(post.cover_image_url),
        datePublished: post.published_at,
        dateModified: post.updated_at || post.published_at,
        author: { '@type': 'Organization', name: post.author_name || 'MG. Pack' },
        publisher: { '@type': 'Organization', name: 'MG. Pack', url: 'https://mgpack.com.au/' }
      });
      document.head.appendChild(ld);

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
        ${others.length ? `<div style="margin-top:52px; padding-top:36px; border-top:1px solid var(--rule);"><h2 style="font-size:22px; margin-bottom:18px;">More from MG. Pack</h2><div class="blog-grid">${others.map(renderBlogCard).join('')}</div></div>` : ''}`;
    }
  }

  // ---------- Live Supabase Hydration (Settings + Products + Blogs + Hero Media in parallel) ----------
  async function hydrateFromSupabase() {
    const [settingsRows, productRows, blogRows, heroRows] = await Promise.all([
      sbFetch('mgpack_site_settings?id=eq.1&select=*'),
      sbFetch('mgpack_products?is_active=eq.true&order=sort_order.asc,id.asc&select=*'),
      sbFetch('mgpack_blogs?is_published=eq.true&order=published_at.desc&select=*'),
      sbFetch('mgpack_hero_media?is_active=eq.true&order=sort_order.asc,id.asc&select=*')
    ]);

    if (Array.isArray(settingsRows) && settingsRows[0]) {
      applySiteSettings(settingsRows[0]);
    }
    if (Array.isArray(productRows) && productRows.length) {
      products = productRows.map(mapDbProduct);
      renderAllProductGrids();
    }
    if (Array.isArray(blogRows)) {
      blogs = blogRows;
      renderBlogViews();
    }
    if (Array.isArray(heroRows) && heroRows.length) {
      mountHeroSlider(heroRows);
    }
  }

  // ---------- Predictive Search ----------
  function initHeaderSearch() {
    document.querySelectorAll('[data-site-search]').forEach((form) => {
      const input = form.querySelector('input[type="search"]');
      const dropdown = form.querySelector('.search-dropdown');
      if (!input || !dropdown) return;

      function updateDropdown() {
        const q = input.value.trim().toLowerCase();
        if (q.length < 2) { dropdown.classList.remove('is-open'); return; }
        const matches = products.filter((p) =>
          [p.sku, p.name, p.categoryName, p.subGroup, p.dimensions, p.summary, ...p.badges].join(' ').toLowerCase().includes(q)
        ).slice(0, 5);

        if (!matches.length) {
          dropdown.innerHTML = `<div style="padding:14px; font-size:13.5px; color:var(--quiet);">No SKU match for "<strong>${esc(input.value)}</strong>". <a href="${ROOT}request-a-quote.html" style="color:var(--emerald); font-weight:700; text-decoration:underline;">Enquire for custom sizes →</a></div>`;
        } else {
          dropdown.innerHTML = matches.map((p) => `
            <div class="search-result-item">
              <img class="search-result-thumb" src="${resolveAsset(p.image)}" alt=""/>
              <div>
                <a class="search-result-title" href="${ROOT}products/${esc(p.category)}.html">${esc(p.name)}</a>
                <div class="search-result-meta"><span class="sku-badge" style="padding:1px 6px; font-size:10.5px;">${esc(p.sku)}</span> · ${esc(p.dimensions)}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-quick-add="${esc(p.sku)}">+ Quote</button>
            </div>`).join('') + `
            <div class="search-dropdown-foot">
              <span>Need a specific carton size?</span>
              <a href="${ROOT}products/index.html?q=${encodeURIComponent(input.value)}" style="color:var(--emerald); font-weight:700;">View all results →</a>
            </div>`;
        }
        dropdown.classList.add('is-open');
      }

      input.addEventListener('input', updateDropdown);
      input.addEventListener('focus', updateDropdown);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        window.location.href = `${ROOT}products/index.html?q=${encodeURIComponent(input.value.trim())}`;
      });
      document.addEventListener('click', (e) => { if (!form.contains(e.target)) dropdown.classList.remove('is-open'); });
    });
  }

  // ---------- Mega Menu & Sticky Header ----------
  function initNavigation() {
    const header = document.querySelector('.site-header');
    window.addEventListener('scroll', () => { header?.classList.toggle('is-scrolled', window.scrollY > 36); }, { passive: true });

    const navItems = document.querySelectorAll('.nav-item[data-has-menu]');
    navItems.forEach((item) => {
      const trigger = item.querySelector('.nav-link');
      trigger?.addEventListener('click', (e) => {
        e.preventDefault();
        const isOpen = item.classList.contains('is-open');
        navItems.forEach((n) => {
          n.classList.remove('is-open');
          n.querySelector('.nav-link')?.setAttribute('aria-expanded', 'false');
        });
        if (!isOpen) {
          item.classList.add('is-open');
          trigger.setAttribute('aria-expanded', 'true');
        }
      });
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.nav-item[data-has-menu]')) {
        navItems.forEach((n) => {
          n.classList.remove('is-open');
          n.querySelector('.nav-link')?.setAttribute('aria-expanded', 'false');
        });
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        navItems.forEach((n) => n.classList.remove('is-open'));
        closeQuoteDrawer();
        document.getElementById('mobileDrawer')?.classList.remove('is-open');
      }
    });

    const megaCats = document.querySelectorAll('[data-mega-cat]');
    const megaTitle = document.getElementById('megaMidTitle');
    const megaDesc = document.getElementById('megaMidDesc');
    const megaSubs = document.getElementById('megaMidSubs');
    const megaCta = document.getElementById('megaMidCta');
    const megaSubMap = {
      'plastic-containers': [
        { label: '500ml–1000ml Rectangular Boxes', href: 'products/plastic-containers.html#rectangular' },
        { label: 'Round Deli Tubs & Soup Bowls', href: 'products/plastic-containers.html#deli-tubs' },
        { label: '70ml Sauce & Portion Cups', href: 'products/plastic-containers.html#sauce-cups' },
        { label: 'Container Sizing Chart', href: 'products/plastic-containers.html#specs' }
      ],
      'aluminum-foil-trays': [
        { label: '44cm × 150m Heavy-Duty Foil', href: 'products/aluminum-foil-trays.html#foil-rolls' },
        { label: '30cm × 150m All-Purpose Foil', href: 'products/aluminum-foil-trays.html#foil-rolls' },
        { label: '440ml & 850ml Takeaway Trays', href: 'products/aluminum-foil-trays.html#takeaway-trays' },
        { label: 'Half-Size Gastronorm Trays', href: 'products/aluminum-foil-trays.html#catering-trays' }
      ],
      'food-handling-gloves': [
        { label: 'HACCP Blue Nitrile (S–XL)', href: 'products/food-handling-gloves.html#nitrile' },
        { label: 'Powder-Free Vinyl Gloves', href: 'products/food-handling-gloves.html#vinyl' },
        { label: 'Embossed PE Prep Gloves', href: 'products/food-handling-gloves.html#pe-gloves' },
        { label: 'Glove Material Comparison', href: 'products/food-handling-gloves.html#sizing' }
      ],
      'cling-wrap': [
        { label: '45cm × 600m Catering Roll', href: 'products/cling-wrap.html#catering-rolls' },
        { label: '33cm × 600m Bench Roll', href: 'products/cling-wrap.html#catering-rolls' },
        { label: '300m Compact Dispenser Box', href: 'products/cling-wrap.html#compact' },
        { label: 'Dispenser Core Refill Rolls', href: 'products/cling-wrap.html#refills' }
      ]
    };
    function setMegaCat(slug) {
      const c = categories.find((x) => x.slug === slug) || categories[0];
      if (!c || !megaTitle) return;
      megaCats.forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-mega-cat') === c.slug));
      megaTitle.textContent = c.name;
      megaDesc.textContent = c.shortDesc;
      megaSubs.innerHTML = (megaSubMap[c.slug] || []).map((s) =>
        `<a class="mega-sub-link" href="${ROOT}${s.href}"><span>${esc(s.label)}</span><span>→</span></a>`
      ).join('');
      megaCta.setAttribute('href', `${ROOT}${c.url}`);
      megaCta.textContent = `View all ${c.name} →`;
    }
    megaCats.forEach((b) => {
      b.addEventListener('mouseenter', () => setMegaCat(b.getAttribute('data-mega-cat')));
      b.addEventListener('focus', () => setMegaCat(b.getAttribute('data-mega-cat')));
      b.addEventListener('click', () => {
        const c = categories.find((x) => x.slug === b.getAttribute('data-mega-cat'));
        if (c) window.location.href = `${ROOT}${c.url}`;
      });
    });
    if (megaCats.length) setMegaCat('plastic-containers');

    document.getElementById('openMobileMenu')?.addEventListener('click', () => document.getElementById('mobileDrawer')?.classList.add('is-open'));
    document.getElementById('closeMobileMenu')?.addEventListener('click', () => document.getElementById('mobileDrawer')?.classList.remove('is-open'));
  }

  // ---------- Sample-Matched Scrolling Hero Carousel (Images & Videos from Supabase) ----------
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
    const stage = document.getElementById('heroBannerStage');
    if (!track || !slidesData || !slidesData.length) return;

    clearInterval(heroTimer);
    track.innerHTML = slidesData.map((s, i) => {
      const src = resolveAsset(s.media_url);
      if (s.media_type === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(src)) {
        return `<div class="hero-banner-slide"><video src="${esc(src)}" ${s.poster_url ? `poster="${esc(resolveAsset(s.poster_url))}"` : ''} autoplay muted loop playsinline preload="metadata"></video></div>`;
      }
      return `<div class="hero-banner-slide"><img src="${esc(src)}" alt="${esc(s.alt_text || 'MG. Pack restaurant packaging')}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}/></div>`;
    }).join('');

    if (dotsWrap) {
      dotsWrap.innerHTML = slidesData.map((_, i) =>
        `<button type="button" class="hero-banner-dot ${i === 0 ? 'is-active' : ''}" data-hero-idx="${i}" aria-label="Slide ${i + 1}"></button>`
      ).join('');
    }

    let idx = 0;
    let paused = false;

    function goTo(n) {
      idx = (n + slidesData.length) % slidesData.length;
      track.style.transform = `translateX(-${idx * 100}%)`;
      const cur = slidesData[idx];
      if (capTop) capTop.textContent = cur.caption_top || 'Behind every great meal,';
      if (capBold) capBold.textContent = cur.caption_bold || 'the right essentials.';
      if (capLink) capLink.setAttribute('href', resolveAsset(cur.link_url || 'products/index.html'));
      dotsWrap?.querySelectorAll('.hero-banner-dot').forEach((d, i) => d.classList.toggle('is-active', i === idx));
      // Restart video on active slide if present
      track.querySelectorAll('video').forEach((v, i) => {
        if (i === idx) v.play().catch(() => {});
        else v.pause();
      });
    }

    dotsWrap?.querySelectorAll('.hero-banner-dot').forEach((d) => {
      d.addEventListener('click', () => goTo(Number(d.dataset.heroIdx)));
    });
    if (prevBtn) prevBtn.onclick = () => goTo(idx - 1);
    if (nextBtn) nextBtn.onclick = () => goTo(idx + 1);
    if (pauseBtn) {
      pauseBtn.textContent = 'Pause';
      pauseBtn.onclick = () => {
        paused = !paused;
        pauseBtn.textContent = paused ? 'Play' : 'Pause';
      };
    }

    // Touch swipe support
    if (stage && !stage.dataset.swipeBound) {
      stage.dataset.swipeBound = '1';
      let sx = 0;
      stage.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - sx;
        if (Math.abs(dx) > 40) goTo(idx + (dx < 0 ? 1 : -1));
      }, { passive: true });
    }

    const showControls = slidesData.length > 1;
    if (prevBtn) prevBtn.style.display = showControls ? 'inline-flex' : 'none';
    if (nextBtn) nextBtn.style.display = showControls ? 'inline-flex' : 'none';
    if (pauseBtn) pauseBtn.style.display = showControls ? 'inline-block' : 'none';

    goTo(0);
    if (showControls) {
      heroTimer = setInterval(() => { if (!paused) goTo(idx + 1); }, 5200);
    }
  }

  function initHeroCarousel() {
    if (!document.getElementById('heroBannerTrack')) return;
    // Mount instant fallback slides immediately so LCP is fast before Supabase hydration completes
    mountHeroSlider([
      { media_type: 'image', media_url: 'assets/images/hero-emerald-packaging.jpg', caption_top: 'Behind every great meal,', caption_bold: 'the right essentials.', alt_text: 'MG. Pack takeaway containers, aluminum trays, foil roll, cling wrap and blue nitrile gloves', link_url: 'products/index.html' },
      { media_type: 'image', media_url: 'assets/images/plastic-containers.jpg', caption_top: 'Leak-resistant & microwave safe,', caption_bold: '500ml to 1000ml containers.', alt_text: 'Stacked black rectangular plastic takeaway containers and ribbed round deli tubs', link_url: 'products/plastic-containers.html' },
      { media_type: 'image', media_url: 'assets/images/aluminum-foil-trays.jpg', caption_top: 'Oven-ready performance,', caption_bold: 'heavy-duty foil & trays.', alt_text: 'Commercial aluminum catering trays stacked beside heavy-duty foil roll', link_url: 'products/aluminum-foil-trays.html' },
      { media_type: 'image', media_url: 'assets/images/food-handling-gloves.jpg', caption_top: 'HACCP-ready kitchen hygiene,', caption_bold: 'powder-free nitrile & vinyl.', alt_text: 'Blue nitrile food-handling gloves beside commercial dispenser box', link_url: 'products/food-handling-gloves.html' }
    ]);
  }

  // ---------- Enquiry Forms (Supabase + Retained PocketBase + FormSubmit Email) ----------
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
        if (typeof honey === 'string' && honey.trim() !== '') {
          if (statusEl) { statusEl.className = 'form-status is-success'; statusEl.textContent = 'Thank you. Your enquiry has been received.'; }
          form.reset();
          return;
        }

        const selectedCategories = fd.getAll('categories').map(String).join(', ');
        const payload = {
          name: String(fd.get('name') || '').trim(),
          business: String(fd.get('business') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          categories: selectedCategories || 'General Packaging Enquiry',
          message: String(fd.get('message') || '').trim()
        };

        if (!payload.name || !payload.business || !payload.email || payload.message.length < 10) {
          if (statusEl) {
            statusEl.className = 'form-status is-error';
            statusEl.textContent = 'Please complete your name, business name, email, and requirements (at least 10 characters).';
          }
          return;
        }

        const origLabel = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending enquiry…'; }

        let delivered = false;
        // 1. Save enquiry directly to Supabase mgpack_enquiries (viewable in /admin/)
        try {
          const sbRes = await fetch(`${cfg.supabaseUrl}/rest/v1/mgpack_enquiries`, {
            method: 'POST',
            headers: { apikey: cfg.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({ ...payload, source_page: window.location.href })
          });
          if (sbRes.ok) delivered = true;
        } catch (_) {}

        // 2. Also post to retained Hostinger PocketBase endpoint when on mgpack.com.au
        if (location.hostname === 'mgpack.com.au' || location.hostname === 'www.mgpack.com.au') {
          try {
            const pbRes = await fetch(cfg.pocketbaseEndpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            if (pbRes.ok) delivered = true;
          } catch (_) {}
        }

        // 3. Also dispatch email notification via FormSubmit AJAX to contact@mgpack.com.au
        try {
          const fsRes = await fetch(cfg.staticFormEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              _subject: `MG. Pack Enquiry — ${payload.business} (${payload.categories})`,
              _template: 'table',
              _captcha: 'false',
              ...payload,
              source_page: window.location.href
            })
          });
          if (fsRes.ok) delivered = true;
        } catch (_) {}

        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origLabel; }

        if (delivered) {
          pushDataLayer({ event: 'generate_lead', form_name: form.getAttribute('data-mgpack-form') || 'enquiry', categories: payload.categories });
          if (statusEl) {
            statusEl.className = 'form-status is-success';
            statusEl.innerHTML = `<strong>Enquiry received.</strong> Thank you, ${esc(payload.name)}. Our Melbourne team has logged your request for <strong>${esc(payload.business)}</strong>. For urgent pricing, call <a href="tel:${esc(cfg.phoneRaw)}" style="text-decoration:underline; font-weight:700;">${esc(cfg.phoneDisplay)}</a>.`;
          }
          form.reset();
        } else {
          const waHref = buildWhatsAppUrl(`Hi MG. Pack,\nName: ${payload.name}\nBusiness: ${payload.business}\nEmail: ${payload.email}\nPhone: ${payload.phone}\nCategories: ${payload.categories}\n\n${payload.message}`);
          if (statusEl) {
            statusEl.className = 'form-status is-error';
            statusEl.innerHTML = `Could not reach server. Send directly via <a href="${waHref}" target="_blank" rel="noopener" style="text-decoration:underline; font-weight:700;">WhatsApp (${esc(cfg.phoneDisplay)})</a> or email <strong>${esc(cfg.email)}</strong>.`;
          }
        }
      });
    });

    // In-Drawer Quote Submission Form (Step 2 inside #quoteDrawer)
    const drawerForm = document.getElementById('drawerQuoteForm');
    if (drawerForm) {
      drawerForm.addEventListener('submit', async (e) => {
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

        if (!name || !business || !email) {
          if (statusEl) { statusEl.className = 'form-status is-error'; statusEl.textContent = 'Please enter your name, business name, and email address.'; }
          return;
        }
        const cats = Array.from(new Set(items.map((i) => i.categoryName))).join(', ') || 'Quote List Enquiry';
        const message = [buildQuoteSummaryText(items), notes ? `\nNotes / Suburb: ${notes}` : ''].filter(Boolean).join('\n').trim() || 'Quote list submission from website drawer.';
        const payload = { name, business, email, phone, categories: cats, message };

        const orig = submitBtn.textContent;
        submitBtn.disabled = true; submitBtn.textContent = 'Submitting quote…';

        let delivered = false;
        try {
          const sbRes = await fetch(`${cfg.supabaseUrl}/rest/v1/mgpack_enquiries`, {
            method: 'POST',
            headers: { apikey: cfg.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({ ...payload, source_page: window.location.href + ' (Quote Drawer)' })
          });
          if (sbRes.ok) delivered = true;
        } catch (_) {}

        try {
          const fsRes = await fetch(cfg.staticFormEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ _subject: `MG. Pack Quote Request — ${business}`, _template: 'table', _captcha: 'false', ...payload, source_page: window.location.href })
          });
          if (fsRes.ok) delivered = true;
        } catch (_) {}

        submitBtn.disabled = false; submitBtn.textContent = orig;

        if (delivered) {
          pushDataLayer({ event: 'generate_lead', form_name: 'quote_drawer', categories: cats, items_count: items.length });
          if (statusEl) {
            statusEl.className = 'form-status is-success';
            statusEl.innerHTML = `<strong>Quote submitted!</strong> Thank you, ${esc(name)}. Your ${items.length}-item quote for <strong>${esc(business)}</strong> has been received. We’ll respond shortly — or call <a href="tel:${esc(cfg.phoneRaw)}" style="text-decoration:underline; font-weight:700;">${esc(cfg.phoneDisplay)}</a>.`;
          }
          drawerForm.reset();
          saveQuote([]);
          showToast('Quote request submitted!');
        } else {
          if (statusEl) {
            statusEl.className = 'form-status is-error';
            statusEl.innerHTML = `Connection issue. Please send via <a href="${buildWhatsAppUrl()}" target="_blank" rel="noopener" style="text-decoration:underline; font-weight:700;">WhatsApp (${esc(cfg.phoneDisplay)})</a>.`;
          }
        }
      });
    }
  }

  // ---------- Retained Cookie Consent Mode v2 ----------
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
    document.querySelectorAll('[data-open-cookie-settings]').forEach((el) => {
      el.addEventListener('click', (e) => { e.preventDefault(); banner.classList.add('is-open'); choicesBox?.classList.add('is-open'); });
    });
  }

  // ---------- Global Click Delegation ----------
  document.addEventListener('click', (e) => {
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
      setDrawerStep(2);
      document.getElementById('drawerName')?.focus();
      return;
    }
    if (e.target.closest('#drawerBackStepBtn')) {
      setDrawerStep(1);
      return;
    }
    if (e.target.closest('[data-open-quote-drawer]')) { openQuoteDrawer(); return; }
    if (e.target.closest('[data-close-quote-drawer]') || e.target.id === 'quoteDrawerBackdrop') closeQuoteDrawer();
  });

  // ---------- Boot ----------
  document.addEventListener('DOMContentLoaded', () => {
    renderAllProductGrids();
    initCataloguePage();
    initHeaderSearch();
    initNavigation();
    initHeroCarousel();
    initEnquiryForms();
    initCookieConsent();
    updateQuoteUI();
    hydrateFromSupabase();
  });
})();

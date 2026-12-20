/* ==========================================================================
   MG. Pack Interactive Engine
   - Persistent Quote List & Slide-out Drawer
   - Predictive Product / SKU Search
   - 3-Column Mega Menu & Mobile Drawer
   - Hero Carousel
   - Catalogue Filtering & Grid Density Switcher
   - Retained packaging_enquiries Form Submission + GTM-P239HW3R Events
   - Retained Cookie Consent Mode v2 (cc_cookie)
   ========================================================================== */
(function () {
  'use strict';

  const QUOTE_KEY = 'mgpack_quote_v1';
  const CONSENT_COOKIE = 'cc_cookie';
  const cfg = window.MGPACK_CONFIG || {};
  const products = window.MGPACK_PRODUCTS || [];
  const categories = window.MGPACK_CATEGORIES || [];
  const bundles = window.MGPACK_BUNDLES || {};

  // Compute root prefix dynamically from <html data-root="">
  const ROOT = document.documentElement.getAttribute('data-root') || '';
  const asset = (p) => ROOT + p;

  // ---------- Utilities ----------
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

  // ---------- Quote Store ----------
  function loadQuote() {
    try {
      const raw = localStorage.getItem(QUOTE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveQuote(items) {
    try {
      localStorage.setItem(QUOTE_KEY, JSON.stringify(items));
    } catch (_) {}
    updateQuoteUI();
  }

  function addToQuote(sku, uom, qty) {
    const prod = products.find((p) => p.sku === sku);
    if (!prod) return;
    const quantity = Math.max(1, parseInt(qty, 10) || 1);
    const selectedUom = uom || prod.uoms[0];
    const items = loadQuote();
    const existing = items.find((i) => i.sku === sku && i.uom === selectedUom);
    if (existing) {
      existing.qty += quantity;
    } else {
      items.push({
        sku: prod.sku,
        name: prod.name,
        categoryName: prod.categoryName,
        uom: selectedUom,
        qty: quantity
      });
    }
    saveQuote(items);
    pushDataLayer({ event: 'add_to_quote', sku: prod.sku, item_name: prod.name, uom: selectedUom, quantity });
    showToast(`Added ${quantity} × ${prod.sku} to Quote List`);
  }

  function addBundleToQuote(bundleKey) {
    const bundle = bundles[bundleKey];
    if (!bundle) return;
    bundle.items.forEach((it) => addToQuote(it.sku, it.uom, it.qty));
    showToast(`Added "${bundle.label}" to your Quote List`);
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
    const lines = items.map((i) => `- [${i.sku}] ${i.name} | ${i.uom} × ${i.qty}`);
    return `Requested Supply List:\n${lines.join('\n')}`;
  }

  function buildWhatsAppUrl(customText) {
    const items = loadQuote();
    const body = customText || (items.length
      ? `Hi MG. Pack, I'd like a wholesale quote for:\n\n${buildQuoteSummaryText(items)}\n\nPlease confirm trade pricing and availability.`
      : `Hi MG. Pack, I'd like to enquire about wholesale restaurant packaging supplies for my kitchen.`);
    return `https://wa.me/${cfg.whatsappNumber || '61433867879'}?text=${encodeURIComponent(body)}`;
  }

  function updateQuoteUI() {
    const items = loadQuote();
    const totalCount = items.reduce((sum, i) => sum + (i.qty || 1), 0);
    document.querySelectorAll('[data-quote-count]').forEach((el) => {
      el.textContent = String(totalCount);
    });

    // Update Slide-out Drawer
    const drawerBody = document.getElementById('quoteDrawerBody');
    const drawerWa = document.getElementById('quoteDrawerWa');
    if (drawerBody) {
      if (!items.length) {
        drawerBody.innerHTML = `
          <div style="text-align:center; padding: 36px 16px;">
            <p style="font-weight:700; font-size:16px; margin-bottom:8px; color:var(--ink-deep);">Your quote list is empty</p>
            <p style="font-size:14px; color:var(--quiet); margin-bottom:18px;">Browse plastic containers, foil trays, gloves, or cling wrap and click <strong>Add to Quote</strong> to build your supply list.</p>
            <a class="btn btn-primary btn-sm" href="${asset('products/index.html')}">Browse Product Range →</a>
          </div>`;
      } else {
        drawerBody.innerHTML = items.map((it, idx) => `
          <div class="drawer-item">
            <div class="drawer-item-top">
              <div>
                <span class="sku-badge" style="margin-bottom:6px;">${esc(it.sku)}</span>
                <h4>${esc(it.name)}</h4>
                <p style="font-size:12.5px; color:var(--quiet); margin-top:3px;">${esc(it.uom)}</p>
              </div>
              <button type="button" class="drawer-remove" data-remove-quote="${idx}">Remove</button>
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between;">
              <span style="font-size:12.5px; color:var(--quiet);">${esc(it.categoryName)}</span>
              <div class="qty-stepper">
                <button type="button" data-quote-delta="-1" data-quote-idx="${idx}" aria-label="Decrease quantity">−</button>
                <input type="text" readonly value="${it.qty}" aria-label="Quantity"/>
                <button type="button" data-quote-delta="1" data-quote-idx="${idx}" aria-label="Increase quantity">+</button>
              </div>
            </div>
          </div>`).join('');
      }
    }
    if (drawerWa) drawerWa.setAttribute('href', buildWhatsAppUrl());

    // Update Dedicated Request-a-Quote Page List (if present)
    const pageList = document.getElementById('quotePageItems');
    const quoteMsgField = document.getElementById('quoteMessageField');
    if (pageList) {
      if (!items.length) {
        pageList.innerHTML = `
          <div style="background:var(--paper); border:1px dashed var(--rule-light); border-radius:16px; padding:28px; text-align:center;">
            <h3 style="font-size:18px; margin-bottom:8px;">Your quote list is ready for products</h3>
            <p style="color:var(--quiet); font-size:14.5px; margin-bottom:18px;">You can submit the enquiry form directly below, or browse our trade catalogue to add exact SKUs &amp; carton quantities.</p>
            <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
              <a class="btn btn-primary btn-sm" href="${asset('products/index.html')}">Browse Full Catalogue →</a>
              <button type="button" class="btn btn-outline btn-sm" data-add-bundle="restaurant-starter">+ Add Restaurant Starter Pack</button>
            </div>
          </div>`;
      } else {
        pageList.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <strong style="color:var(--emerald);">${items.length} line item${items.length > 1 ? 's' : ''} (${totalCount} units) in your quote</strong>
            <button type="button" class="drawer-remove" id="clearQuoteAllBtn">Clear list</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${items.map((it, idx) => `
              <div class="drawer-item" style="flex-direction:row; align-items:center; justify-content:space-between; flex-wrap:wrap;">
                <div>
                  <span class="sku-badge">${esc(it.sku)}</span>
                  <strong style="display:block; margin-top:4px; font-size:14.5px;">${esc(it.name)}</strong>
                  <span style="font-size:12.5px; color:var(--quiet);">${esc(it.uom)}</span>
                </div>
                <div style="display:flex; align-items:center; gap:12px;">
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
        quoteMsgField.value = `${buildQuoteSummaryText(items)}\n\nPreferred delivery suburb / notes: `;
      }
      // Auto-check matching category checkboxes on quote page
      const catNames = new Set(items.map((i) => i.categoryName.toLowerCase()));
      document.querySelectorAll('input[name="categories"]').forEach((cb) => {
        if (catNames.has(cb.value.toLowerCase())) cb.checked = true;
      });
    }

    // Update any WhatsApp quote CTA links
    document.querySelectorAll('[data-wa-quote]').forEach((a) => {
      a.setAttribute('href', buildWhatsAppUrl());
    });
  }

  function openQuoteDrawer() {
    document.getElementById('quoteDrawerBackdrop')?.classList.add('is-open');
    document.getElementById('quoteDrawer')?.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }
  function closeQuoteDrawer() {
    document.getElementById('quoteDrawerBackdrop')?.classList.remove('is-open');
    document.getElementById('quoteDrawer')?.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  // ---------- Render SKU Card HTML ----------
  function renderSkuCard(prod) {
    return `
      <article class="sku-card" data-sku-card="${esc(prod.sku)}" data-cat="${esc(prod.category)}">
        <div class="sku-card-top">
          <span class="sku-badge">${esc(prod.sku)}</span>
          <span style="font-size:11.5px; font-weight:700; color:var(--gold-text);">${esc(prod.subGroup)}</span>
        </div>
        <div class="sku-card-img">
          <img src="${asset(prod.image)}" alt="${esc(prod.name)}" loading="lazy"/>
        </div>
        <div>
          <h3>${esc(prod.name)}</h3>
          <p class="sku-dims" style="margin-top:4px;">${esc(prod.dimensions)}</p>
        </div>
        <p style="font-size:13.5px; color:var(--quiet); line-height:1.5;">${esc(prod.summary)}</p>
        <div class="sku-badges">
          ${prod.badges.map((b) => `<span class="sku-mini-tag">${esc(b)}</span>`).join('')}
        </div>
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

  // ---------- Populate Dynamic Product Grids ----------
  function initProductGrids() {
    // 1. Category-specific grids (data-sku-category="plastic-containers" or "featured")
    document.querySelectorAll('[data-sku-grid]').forEach((container) => {
      const mode = container.getAttribute('data-sku-grid');
      let list = [];
      if (mode === 'featured') {
        const featuredSkus = ['MGP-PC-750R', 'MGP-AF-44150', 'MGP-FG-NITM', 'MGP-CW-45600'];
        list = featuredSkus.map((s) => products.find((p) => p.sku === s)).filter(Boolean);
      } else {
        list = products.filter((p) => p.category === mode);
      }
      container.innerHTML = list.map(renderSkuCard).join('');
    });

    // 2. Full Interactive Catalogue Page
    const catGrid = document.getElementById('catalogueGrid');
    if (catGrid) {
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
          const qOk = !q || [p.sku, p.name, p.categoryName, p.subGroup, p.dimensions, p.material, p.summary, ...p.badges].join(' ').toLowerCase().includes(q);
          return catOk && qOk;
        });

        if (sortBy === 'name') filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
        if (sortBy === 'sku') filtered = [...filtered].sort((a, b) => a.sku.localeCompare(b.sku));

        if (countEl) countEl.textContent = `Showing ${filtered.length} of ${products.length} trade packaging lines`;
        if (!filtered.length) {
          catGrid.innerHTML = `<div style="grid-column:1/-1; background:var(--white); border:1px solid var(--rule-light); border-radius:16px; padding:40px; text-align:center;">
            <h3 style="margin-bottom:8px;">No matching SKUs found</h3>
            <p style="color:var(--quiet); margin-bottom:16px;">Looking for a specific container capacity, foil width, or glove grade? Tell us what your kitchen needs.</p>
            <a class="btn btn-primary btn-sm" href="${asset('request-a-quote.html')}">Request a Custom Quote →</a>
          </div>`;
        } else {
          catGrid.innerHTML = filtered.map(renderSkuCard).join('');
        }

        document.querySelectorAll('[data-filter-cat]').forEach((btn) => {
          btn.classList.toggle('is-active', btn.getAttribute('data-filter-cat') === activeCat);
        });
      }

      document.querySelectorAll('[data-filter-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCat = btn.getAttribute('data-filter-cat');
          renderCatalogue();
        });
      });
      searchInput?.addEventListener('input', (e) => { query = e.target.value; renderCatalogue(); });
      sortSelect?.addEventListener('change', (e) => { sortBy = e.target.value; renderCatalogue(); });
      document.querySelectorAll('[data-density]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cols = btn.getAttribute('data-density');
          catGrid.classList.toggle('cols-3', cols === '3');
          document.querySelectorAll('[data-density]').forEach((b) => b.classList.toggle('is-active', b === btn));
        });
      });
      renderCatalogue();
    }
  }

  // ---------- Predictive Header Search ----------
  function initHeaderSearch() {
    document.querySelectorAll('[data-site-search]').forEach((form) => {
      const input = form.querySelector('input[type="search"]');
      const dropdown = form.querySelector('.search-dropdown');
      if (!input || !dropdown) return;

      function updateDropdown() {
        const q = input.value.trim().toLowerCase();
        if (q.length < 2) {
          dropdown.classList.remove('is-open');
          return;
        }
        const matches = products.filter((p) =>
          [p.sku, p.name, p.categoryName, p.subGroup, p.dimensions, ...p.badges].join(' ').toLowerCase().includes(q)
        ).slice(0, 5);

        if (!matches.length) {
          dropdown.innerHTML = `<div style="padding:16px; font-size:13.5px; color:var(--quiet);">No direct SKU match for "<strong>${esc(input.value)}</strong>". <a href="${asset('request-a-quote.html')}" style="color:var(--emerald); font-weight:700; text-decoration:underline;">Enquire for custom specs →</a></div>`;
        } else {
          dropdown.innerHTML = matches.map((p) => `
            <div class="search-result-item">
              <img class="search-result-thumb" src="${asset(p.image)}" alt=""/>
              <div>
                <a class="search-result-title" href="${asset('products/' + p.category + '.html')}">${esc(p.name)}</a>
                <div class="search-result-meta"><span class="sku-badge" style="padding:1px 7px; font-size:10.5px;">${esc(p.sku)}</span> · ${esc(p.dimensions)}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-quick-add="${esc(p.sku)}">+ Quote</button>
            </div>`).join('') + `
            <div class="search-dropdown-foot">
              <span>Can't find your exact size?</span>
              <a href="${asset('products/index.html?q=' + encodeURIComponent(input.value))}" style="color:var(--emerald); font-weight:700;">View all results →</a>
            </div>`;
        }
        dropdown.classList.add('is-open');
      }

      input.addEventListener('input', updateDropdown);
      input.addEventListener('focus', updateDropdown);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        window.location.href = asset('products/index.html?q=' + encodeURIComponent(input.value.trim()));
      });
      document.addEventListener('click', (e) => {
        if (!form.contains(e.target)) dropdown.classList.remove('is-open');
      });
    });
  }

  // ---------- Mega Menu & Sticky Header ----------
  function initNavigation() {
    const header = document.querySelector('.site-header');
    window.addEventListener('scroll', () => {
      header?.classList.toggle('is-scrolled', window.scrollY > 40);
    }, { passive: true });

    const navItems = document.querySelectorAll('.nav-item[data-has-menu]');
    navItems.forEach((item) => {
      const trigger = item.querySelector('.nav-link');
      trigger?.addEventListener('click', (e) => {
        e.preventDefault();
        const isOpen = item.classList.contains('is-open');
        navItems.forEach((n) => n.classList.remove('is-open'));
        if (!isOpen) item.classList.add('is-open');
      });
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.nav-item[data-has-menu]')) {
        navItems.forEach((n) => n.classList.remove('is-open'));
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        navItems.forEach((n) => n.classList.remove('is-open'));
        closeQuoteDrawer();
        document.getElementById('mobileDrawer')?.classList.remove('is-open');
      }
    });

    // Mega menu category tab switching
    const megaCats = document.querySelectorAll('[data-mega-cat]');
    const megaTitle = document.getElementById('megaMidTitle');
    const megaDesc = document.getElementById('megaMidDesc');
    const megaSubs = document.getElementById('megaMidSubs');
    const megaCta = document.getElementById('megaMidCta');
    const megaSubMap = {
      'plastic-containers': [
        { label: '500ml–1000ml Rectangular Containers', href: 'products/plastic-containers.html#rectangular' },
        { label: 'Round Deli Tubs & Soup Bowls', href: 'products/plastic-containers.html#deli-tubs' },
        { label: 'Sauce & Portion Control Cups', href: 'products/plastic-containers.html#sauce-cups' },
        { label: 'Delivery-Ready Snap-Seal Lids', href: 'products/plastic-containers.html#specs' }
      ],
      'aluminum-foil-trays': [
        { label: '44cm × 150m Heavy-Duty Foil Rolls', href: 'products/aluminum-foil-trays.html#foil-rolls' },
        { label: '30cm × 150m All-Purpose Foil Rolls', href: 'products/aluminum-foil-trays.html#foil-rolls' },
        { label: '440ml & 850ml Takeaway Foil Trays', href: 'products/aluminum-foil-trays.html#takeaway-trays' },
        { label: 'Half-Size Gastronorm Catering Trays', href: 'products/aluminum-foil-trays.html#catering-trays' }
      ],
      'food-handling-gloves': [
        { label: 'HACCP Blue Nitrile Gloves (S–XL)', href: 'products/food-handling-gloves.html#nitrile' },
        { label: 'Powder-Free Vinyl Prep Gloves', href: 'products/food-handling-gloves.html#vinyl' },
        { label: 'Embossed PE Slip-On Food Gloves', href: 'products/food-handling-gloves.html#pe-gloves' },
        { label: 'Glove Sizing & Material Guide', href: 'products/food-handling-gloves.html#sizing' }
      ],
      'cling-wrap': [
        { label: '45cm × 600m Catering Dispenser Roll', href: 'products/cling-wrap.html#catering-rolls' },
        { label: '33cm × 600m Prep Bench Cling Film', href: 'products/cling-wrap.html#catering-rolls' },
        { label: '300m Compact Kitchen Dispenser Roll', href: 'products/cling-wrap.html#compact' },
        { label: 'Refill Core Rolls for Dispensers', href: 'products/cling-wrap.html#refills' }
      ]
    };

    function setMegaCat(slug) {
      const c = categories.find((x) => x.slug === slug) || categories[0];
      if (!c || !megaTitle) return;
      megaCats.forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-mega-cat') === c.slug));
      megaTitle.textContent = c.name;
      megaDesc.textContent = c.shortDesc;
      megaSubs.innerHTML = (megaSubMap[c.slug] || []).map((s) =>
        `<a class="mega-sub-link" href="${asset(s.href)}"><span>${esc(s.label)}</span><span>→</span></a>`
      ).join('');
      megaCta.setAttribute('href', asset(c.url));
      megaCta.textContent = `View all ${c.name} →`;
    }
    megaCats.forEach((b) => {
      b.addEventListener('mouseenter', () => setMegaCat(b.getAttribute('data-mega-cat')));
      b.addEventListener('focus', () => setMegaCat(b.getAttribute('data-mega-cat')));
      b.addEventListener('click', () => {
        const c = categories.find((x) => x.slug === b.getAttribute('data-mega-cat'));
        if (c) window.location.href = asset(c.url);
      });
    });
    if (megaCats.length) setMegaCat('plastic-containers');

    // Mobile drawer
    document.getElementById('openMobileMenu')?.addEventListener('click', () => {
      document.getElementById('mobileDrawer')?.classList.add('is-open');
    });
    document.getElementById('closeMobileMenu')?.addEventListener('click', () => {
      document.getElementById('mobileDrawer')?.classList.remove('is-open');
    });
  }

  // ---------- Hero Carousel ----------
  function initHeroCarousel() {
    const slides = document.querySelectorAll('.hero-slide');
    const dots = document.querySelectorAll('.carousel-dot');
    if (slides.length < 2) return;
    let idx = 0;
    function show(n) {
      idx = (n + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('is-active', i === idx));
      dots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
    }
    dots.forEach((d, i) => d.addEventListener('click', () => show(i)));
    setInterval(() => show(idx + 1), 5500);
  }

  // ---------- Retained packaging_enquiries Form Submission ----------
  function initEnquiryForms() {
    const quoteMsgField = document.getElementById('quoteMessageField');
    quoteMsgField?.addEventListener('input', () => { quoteMsgField.dataset.userEdited = '1'; });

    document.querySelectorAll('form[data-mgpack-form]').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const statusEl = form.querySelector('.form-status');
        const submitBtn = form.querySelector('button[type="submit"]');
        const fd = new FormData(form);

        // Retained honeypot check (company_website)
        const honey = fd.get('company_website');
        fd.delete('company_website');
        if (typeof honey === 'string' && honey.trim() !== '') {
          if (statusEl) {
            statusEl.className = 'form-status is-success';
            statusEl.innerHTML = '<strong>You’re on our list.</strong> Thank you for contacting MG. Pack.';
          }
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
            statusEl.textContent = 'Please complete your name, restaurant/business name, valid email, and requirements (at least 10 characters).';
          }
          return;
        }

        const origLabel = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending your enquiry…'; }

        let delivered = false;
        // 1. Try retained PocketBase /hcgi/platform endpoint first when hosted on Hostinger Horizons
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

        // 2. Static host delivery to contact@mgpack.com.au via FormSubmit AJAX
        if (!delivered) {
          try {
            const fsRes = await fetch(cfg.staticFormEndpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
              body: JSON.stringify({
                _subject: `MG. Pack Website Enquiry — ${payload.business} (${payload.categories})`,
                _template: 'table',
                _captcha: 'false',
                ...payload,
                source_page: window.location.href
              })
            });
            if (fsRes.ok) delivered = true;
          } catch (_) {}
        }

        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origLabel; }

        if (delivered) {
          pushDataLayer({
            event: 'generate_lead',
            form_name: form.getAttribute('data-mgpack-form') || 'packaging_enquiry',
            categories: payload.categories
          });
          if (statusEl) {
            statusEl.className = 'form-status is-success';
            statusEl.innerHTML = `<strong>You’re on our list.</strong> Thank you, ${esc(payload.name)}. Your enquiry for <strong>${esc(payload.business)}</strong> has been sent to MG. Pack (<code>contact@mgpack.com.au</code>). For urgent same-day pricing, call <a href="tel:+61433867879" style="text-decoration:underline; font-weight:700;">+61 433 867 879</a>.`;
          }
          form.reset();
        } else {
          // Graceful offline/network fallback: offer instant WhatsApp & Email dispatch
          const waHref = buildWhatsAppUrl(`Hi MG. Pack,\nName: ${payload.name}\nBusiness: ${payload.business}\nEmail: ${payload.email}\nPhone: ${payload.phone}\nCategories: ${payload.categories}\n\n${payload.message}`);
          const mailHref = `mailto:contact@mgpack.com.au?subject=${encodeURIComponent('Packaging Quote — ' + payload.business)}&body=${encodeURIComponent(`Name: ${payload.name}\nBusiness: ${payload.business}\nPhone: ${payload.phone}\nCategories: ${payload.categories}\n\n${payload.message}`)}`;
          if (statusEl) {
            statusEl.className = 'form-status is-error';
            statusEl.innerHTML = `We couldn’t reach the mail server from your current connection. Send your details immediately via <a href="${waHref}" target="_blank" rel="noopener" style="text-decoration:underline; font-weight:700;">WhatsApp (+61 433 867 879)</a> or <a href="${mailHref}" style="text-decoration:underline; font-weight:700;">your email app</a>.`;
          }
        }
      });
    });
  }

  // ---------- Retained Cookie Consent Mode v2 (cc_cookie) ----------
  function initCookieConsent() {
    const banner = document.getElementById('cookieBanner');
    if (!banner) return;

    function readCookie() {
      const prefix = `${CONSENT_COOKIE}=`;
      const entry = document.cookie.split('; ').find((c) => c.startsWith(prefix));
      try { return entry ? JSON.parse(decodeURIComponent(entry.slice(prefix.length))) : null; } catch (_) { return null; }
    }
    function writeConsent(categoriesArr) {
      const payload = encodeURIComponent(JSON.stringify({ categories: categoriesArr, updatedAt: Date.now() }));
      document.cookie = `${CONSENT_COOKIE}=${payload}; path=/; max-age=31536000; SameSite=Lax`;
      window.gtag = window.gtag || function () { (window.dataLayer = window.dataLayer || []).push(arguments); };
      window.gtag('consent', 'update', {
        analytics_storage: categoriesArr.includes('analytics') ? 'granted' : 'denied',
        ad_storage: categoriesArr.includes('marketing') ? 'granted' : 'denied',
        ad_user_data: categoriesArr.includes('marketing') ? 'granted' : 'denied',
        ad_personalization: categoriesArr.includes('marketing') ? 'granted' : 'denied'
      });
      window.dispatchEvent(new CustomEvent('cc:onConsent', { detail: { categories: categoriesArr } }));
      banner.classList.remove('is-open');
    }

    if (!readCookie()) banner.classList.add('is-open');

    banner.querySelector('[data-cc-accept]')?.addEventListener('click', () => writeConsent(['necessary', 'analytics', 'marketing']));
    banner.querySelector('[data-cc-reject]')?.addEventListener('click', () => writeConsent(['necessary']));
    const choicesBox = banner.querySelector('.cookie-choices');
    const customBtn = banner.querySelector('[data-cc-custom]');
    const saveBtn = banner.querySelector('[data-cc-save]');
    customBtn?.addEventListener('click', () => {
      choicesBox?.classList.add('is-open');
      customBtn.style.display = 'none';
      if (saveBtn) saveBtn.style.display = 'inline-flex';
    });
    saveBtn?.addEventListener('click', () => {
      const cats = ['necessary'];
      if (banner.querySelector('#ccAnalytics')?.checked) cats.push('analytics');
      if (banner.querySelector('#ccMarketing')?.checked) cats.push('marketing');
      writeConsent(cats);
    });

    // Allow reopening from Privacy Policy / Footer link
    document.querySelectorAll('[data-open-cookie-settings]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        banner.classList.add('is-open');
        choicesBox?.classList.add('is-open');
      });
    });
  }

  // ---------- Global Event Delegation ----------
  document.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-add-sku]');
    if (addBtn) {
      const sku = addBtn.getAttribute('data-add-sku');
      const card = addBtn.closest('[data-sku-card]');
      const uom = card?.querySelector(`[data-uom-for="${sku}"]`)?.value;
      const qty = card?.querySelector(`[data-qty-for="${sku}"]`)?.value || 1;
      addToQuote(sku, uom, qty);
      return;
    }

    const quickAdd = e.target.closest('[data-quick-add]');
    if (quickAdd) {
      e.preventDefault();
      addToQuote(quickAdd.getAttribute('data-quick-add'), null, 1);
      return;
    }

    const bundleBtn = e.target.closest('[data-add-bundle]');
    if (bundleBtn) {
      addBundleToQuote(bundleBtn.getAttribute('data-add-bundle'));
      return;
    }

    const cardStep = e.target.closest('[data-card-step]');
    if (cardStep) {
      const stepper = cardStep.closest('.qty-stepper');
      const input = stepper?.querySelector('input');
      if (input) {
        const next = Math.max(1, (parseInt(input.value, 10) || 1) + parseInt(cardStep.getAttribute('data-card-step'), 10));
        input.value = String(next);
      }
      return;
    }

    const rm = e.target.closest('[data-remove-quote]');
    if (rm) {
      removeQuoteItem(parseInt(rm.getAttribute('data-remove-quote'), 10));
      return;
    }

    const qd = e.target.closest('[data-quote-delta]');
    if (qd) {
      updateQuoteQty(parseInt(qd.getAttribute('data-quote-idx'), 10), parseInt(qd.getAttribute('data-quote-delta'), 10));
      return;
    }

    if (e.target.closest('#clearQuoteAllBtn')) {
      saveQuote([]);
      showToast('Quote list cleared');
      return;
    }

    if (e.target.closest('[data-open-quote-drawer]')) {
      openQuoteDrawer();
      return;
    }
    if (e.target.closest('[data-close-quote-drawer]') || e.target.id === 'quoteDrawerBackdrop') {
      closeQuoteDrawer();
    }
  });

  // ---------- Boot ----------
  document.addEventListener('DOMContentLoaded', () => {
    initProductGrids();
    initHeaderSearch();
    initNavigation();
    initHeroCarousel();
    initEnquiryForms();
    initCookieConsent();
    updateQuoteUI();
  });
})();

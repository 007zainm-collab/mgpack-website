/* ==========================================================================
   MG. Pack Enterprise Inventory, Costing & Supplier Procurement Controller
   - Strict Admin Auth Gate (Parent Verified Handoff + Supabase Auth Fallback)
   - Live Supabase CRUD across 6 admin-only tables:
     mgpack_suppliers, mgpack_inventory, mgpack_supplier_quotes,
     mgpack_purchase_orders, mgpack_po_items, mgpack_stock_movements
   - 7 Integrated Workspaces:
     1. Overview Dashboard & Alerts
     2. Products, Packaging Specs & 3-Tier Margin Calculator
     3. Supplier Directory & Vendor Scorecard
     4. Multi-Supplier Price Comparison Matrix (1-click Set Preferred)
     5. Live Stock Control, Quick Stocktake & Movement Audit Ledger
     6. Purchase Orders, Auto-Build Reorder PO, Goods Receiving & A4 Print
     7. Reports, Profitability Analytics & CSV Exports
   ========================================================================== */
(function () {
  'use strict';

  const cfg = window.MGPACK_CONFIG;
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);

  const state = {
    actorEmail: 'contact@mgpack.com.au',
    products: [],
    categories: [],
    suppliers: [],
    inventory: [],
    quotes: [],
    pos: [],
    poItems: [],
    movements: [],
    settings: null,
    invSubView: 'balances',
    stocktakeDraft: {}
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
  const aud = (v) => '$' + num(v).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (v) => num(v).toFixed(1) + '%';
  const todayIso = () => new Date().toISOString().slice(0, 10);
  const addDaysIso = (d) => {
    const dt = new Date();
    dt.setDate(dt.getDate() + num(d, 3));
    return dt.toISOString().slice(0, 10);
  };
  const fmtDate = (d) => {
    if (!d) return '—';
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return String(d);
    return dt.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  const fmtDateTime = (d) => {
    if (!d) return '—';
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return String(d);
    return dt.toLocaleString('en-AU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  };
  const cleanPhone = (p) => String(p || '').replace(/[^\d]/g, '');

  function toast(msg, isErr) {
    const el = $('procToast');
    if (!el) return;
    el.textContent = msg;
    el.className = isErr ? 'is-err' : '';
    el.style.display = 'block';
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.style.display = 'none'; }, 3800);
  }
  function setFormStatus(id, ok, msg) {
    const el = $(id);
    if (!el) return;
    el.className = 'status-msg ' + (ok ? 'is-ok' : 'is-err');
    el.textContent = msg;
  }
  function clearFormStatus(id) {
    const el = $(id);
    if (el) { el.className = 'status-msg'; el.textContent = ''; }
  }
  function openModal(id) { $(id)?.classList.add('is-open'); }
  function closeModal(id) { $(id)?.classList.remove('is-open'); }

  // ---------- AUTH GATE ----------
  async function verifyAdminAndBoot() {
    const gate = $('mgAdminAuthGate');
    const title = $('authGateTitle');
    const desc = $('authGateDesc');
    const btn = $('authGateBtn');
    try {
      let parentVerified = false;
      try {
        if (window.parent && window.parent !== window && window.parent.__MGPACK_ADMIN_VERIFIED__ === true) {
          parentVerified = true;
        }
      } catch (_) {}

      const { data: { session } } = await sb.auth.getSession();
      if (!session) {
        if (title) title.textContent = 'Admin Sign-In Required';
        if (desc) desc.textContent = 'This internal inventory, pricing, and supplier procurement console is restricted to signed-in MG. Pack administrators.';
        if (btn) btn.style.display = 'inline-flex';
        return;
      }

      if (!parentVerified) {
        const { data: adminRow, error } = await sb.from('mgpack_admins').select('email').eq('user_id', session.user.id).maybeSingle();
        if (error || !adminRow) {
          if (title) title.textContent = 'Unauthorised Account';
          if (desc) desc.textContent = 'Your signed-in account does not have administrator permissions for MG. Pack procurement.';
          if (btn) btn.style.display = 'inline-flex';
          return;
        }
      }

      state.actorEmail = session.user.email || 'contact@mgpack.com.au';
      if ($('procActorEmail')) $('procActorEmail').textContent = state.actorEmail;
      if (gate) gate.style.display = 'none';
      if ($('procApp')) $('procApp').style.display = 'block';

      bindEvents();
      await loadAllData();
    } catch (err) {
      if (title) title.textContent = 'Session Verification Failed';
      if (desc) desc.textContent = err?.message || 'Unable to verify administrator session.';
      if (btn) btn.style.display = 'inline-flex';
    }
  }

  // ---------- DATA LOADING & COMPUTED LOOKUPS ----------
  async function loadAllData() {
    const btn = $('btnRefreshAll');
    if (btn) { btn.disabled = true; btn.textContent = 'Syncing…'; }
    try {
      const [pRes, cRes, sRes, iRes, qRes, poRes, poiRes, mRes, setRes] = await Promise.all([
        sb.from('mgpack_products').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true }),
        sb.from('mgpack_categories').select('*').order('sort_order', { ascending: true }),
        sb.from('mgpack_suppliers').select('*').order('code', { ascending: true }),
        sb.from('mgpack_inventory').select('*').order('id', { ascending: true }),
        sb.from('mgpack_supplier_quotes').select('*').order('landed_cost_aud', { ascending: true }),
        sb.from('mgpack_purchase_orders').select('*').order('order_date', { ascending: false }).order('id', { ascending: false }),
        sb.from('mgpack_po_items').select('*').order('id', { ascending: true }),
        sb.from('mgpack_stock_movements').select('*').order('created_at', { ascending: false }).limit(250),
        sb.from('mgpack_settings').select('*').limit(1).maybeSingle()
      ]);

      const firstErr = [pRes, cRes, sRes, iRes, qRes, poRes, poiRes, mRes].find((r) => r.error)?.error;
      if (firstErr) throw firstErr;

      state.products = pRes.data || [];
      state.categories = cRes.data || [];
      state.suppliers = sRes.data || [];
      state.inventory = iRes.data || [];
      state.quotes = qRes.data || [];
      state.pos = poRes.data || [];
      state.poItems = poiRes.data || [];
      state.movements = mRes.data || [];
      state.settings = setRes.data || null;

      populateFilterDropdowns();
      renderAll();
    } catch (err) {
      toast('Error loading procurement data: ' + (err?.message || err), true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '↻ Sync Live Data'; }
    }
  }

  const productById = (id) => state.products.find((p) => Number(p.id) === Number(id));
  const supplierById = (id) => state.suppliers.find((s) => Number(s.id) === Number(id));
  const invByProductId = (pid) => state.inventory.find((i) => Number(i.product_id) === Number(pid));

  function getOnOrderByProduct() {
    const map = {};
    const openPoIds = new Set(
      state.pos.filter((po) => ['Draft', 'Sent', 'Confirmed', 'Partially Received'].includes(po.status)).map((po) => Number(po.id))
    );
    state.poItems.forEach((it) => {
      if (!openPoIds.has(Number(it.po_id))) return;
      const rem = Math.max(0, num(it.ordered_cartons) - num(it.received_cartons));
      map[it.product_id] = (map[it.product_id] || 0) + rem;
    });
    return map;
  }

  function enrichInventory() {
    const onOrderMap = getOnOrderByProduct();
    return state.inventory.map((inv) => {
      const prod = productById(inv.product_id) || {};
      const sup = supplierById(inv.preferred_supplier_id) || null;
      const onHand = num(inv.on_hand_cartons);
      const reserved = num(inv.reserved_cartons);
      const available = Math.max(0, onHand - reserved);
      const onOrder = onOrderMap[inv.product_id] || 0;
      const reorder = num(inv.reorder_point);
      const par = num(inv.par_stock);
      const weekly = num(inv.avg_weekly_usage);
      const daysCover = weekly > 0 ? Math.round((available / (weekly / 7))) : 999;
      const landed = num(inv.landed_cost_aud);
      const sell1 = num(inv.sell_tier1_aud);
      const sell2 = num(inv.sell_tier2_aud);
      const sell3 = num(inv.sell_tier3_aud);
      const margin1Pct = sell1 > 0 ? ((sell1 - landed) / sell1) * 100 : 0;
      const margin2Pct = sell2 > 0 ? ((sell2 - landed) / sell2) * 100 : 0;
      const margin3Pct = sell3 > 0 ? ((sell3 - landed) / sell3) * 100 : 0;
      const profit1 = sell1 - landed;
      const stockValue = onHand * landed;
      const retailValue = onHand * sell1;
      const isLow = (available + onOrder) <= reorder;
      const isOut = available <= 0;
      const suggestedReorder = isLow ? Math.max(1, par - available - onOrder) : 0;
      const pallets = num(inv.cartons_per_pallet) > 0 ? onHand / num(inv.cartons_per_pallet) : 0;
      const totalCbm = onHand * num(inv.carton_cbm);
      return {
        ...inv,
        sku: prod.sku || `SKU-${inv.product_id}`,
        productName: prod.name || 'Unnamed Product',
        categorySlug: prod.category_slug || '',
        categoryName: prod.category_name || 'General',
        sizeCapacity: prod.size_capacity || '',
        supplierName: sup ? sup.name : 'Unassigned',
        supplierCode: sup ? sup.code : '—',
        available, onOrder, daysCover, landed, sell1, sell2, sell3,
        margin1Pct, margin2Pct, margin3Pct, profit1,
        stockValue, retailValue, isLow, isOut, suggestedReorder, pallets, totalCbm
      };
    });
  }

  function marginPill(mPct, target) {
    const t = num(target, 25);
    const cls = mPct >= t ? 'pill-ok' : (mPct >= t - 5 ? 'pill-warn' : 'pill-danger');
    return `<span class="pill ${cls}">${pct(mPct)}</span>`;
  }

  function poStatusPill(status) {
    const map = {
      Draft: 'pill-muted',
      Sent: 'pill-info',
      Confirmed: 'pill-gold',
      'Partially Received': 'pill-warn',
      Received: 'pill-ok',
      Cancelled: 'pill-danger'
    };
    return `<span class="pill ${map[status] || 'pill-muted'}">${esc(status)}</span>`;
  }

  function populateFilterDropdowns() {
    const catOpts = ['<option value="all">All Categories</option>']
      .concat(state.categories.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`)).join('');
    if ($('prodCatFilter')) $('prodCatFilter').innerHTML = catOpts;

    const supAllOpts = ['<option value="all">All Suppliers</option>']
      .concat(state.suppliers.map((s) => `<option value="${s.id}">${esc(s.code)} — ${esc(s.name)}</option>`)).join('');
    if ($('quoteSupFilter')) $('quoteSupFilter').innerHTML = supAllOpts;
    if ($('poSupFilter')) $('poSupFilter').innerHTML = supAllOpts;

    const skuFilterOpts = [
      '<option value="all">All Quoted SKUs (Multi-Supplier First)</option>',
      '<option value="multi">Multi-Supplier Compared SKUs Only</option>'
    ].concat(state.products.map((p) => `<option value="${p.id}">${esc(p.sku)} — ${esc(p.name)}</option>`)).join('');
    if ($('quoteSkuFilter')) $('quoteSkuFilter').innerHTML = skuFilterOpts;

    const ledgerSkuOpts = ['<option value="all">All SKUs</option>']
      .concat(state.products.map((p) => `<option value="${p.id}">${esc(p.sku)} — ${esc(p.name)}</option>`)).join('');
    if ($('ledgerSkuFilter')) $('ledgerSkuFilter').innerHTML = ledgerSkuOpts;
  }

  function renderAll() {
    const rows = enrichInventory();
    const lowRows = rows.filter((r) => r.isLow);
    const openPos = state.pos.filter((p) => ['Draft', 'Sent', 'Confirmed', 'Partially Received'].includes(p.status));

    $('badgeAlerts').textContent = String(lowRows.length);
    $('badgeAlerts').classList.toggle('is-alert', lowRows.length > 0);
    $('badgeSkus').textContent = String(rows.length);
    $('badgeSuppliers').textContent = String(state.suppliers.length);
    $('badgeQuotes').textContent = String(state.quotes.length);
    $('badgePos').textContent = String(openPos.length);
    $('countMovements').textContent = String(state.movements.length);

    renderOverview(rows, lowRows, openPos);
    renderProductMaster(rows);
    renderSuppliers(rows);
    renderPriceMatrix(rows);
    renderInventoryBalances(rows);
    renderStocktake(rows);
    renderLedger();
    renderPos();
    renderReports(rows);
  }

  // ---------- 1. OVERVIEW DASHBOARD ----------
  function renderOverview(rows, lowRows, openPos) {
    const totalStockVal = rows.reduce((a, r) => a + r.stockValue, 0);
    const totalRetailVal = rows.reduce((a, r) => a + r.retailValue, 0);
    const blendedMargin = totalRetailVal > 0 ? ((totalRetailVal - totalStockVal) / totalRetailVal) * 100 : 0;
    const totalCartons = rows.reduce((a, r) => a + num(r.on_hand_cartons), 0);
    const totalPallets = rows.reduce((a, r) => a + r.pallets, 0);
    const totalCbm = rows.reduce((a, r) => a + r.totalCbm, 0);
    const openPoTotal = openPos.reduce((a, p) => a + num(p.total_aud), 0);
    const outCount = rows.filter((r) => r.isOut).length;

    $('overviewKpiGrid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Stock Value on Hand</div>
        <div class="kpi-value">${aud(totalStockVal)}</div>
        <div class="kpi-sub">At AUD landed carton cost</div>
      </div>
      <div class="kpi-card is-gold">
        <div class="kpi-label">Wholesale Value (T1)</div>
        <div class="kpi-value">${aud(totalRetailVal)}</div>
        <div class="kpi-sub">Blended gross margin <strong>${pct(blendedMargin)}</strong></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Physical Stock</div>
        <div class="kpi-value">${totalCartons.toLocaleString('en-AU')} <span style="font-size:13px;font-weight:600;">ctns</span></div>
        <div class="kpi-sub">${totalPallets.toFixed(1)} pallets · ${totalCbm.toFixed(1)} m³</div>
      </div>
      <div class="kpi-card ${lowRows.length ? 'is-danger' : ''}">
        <div class="kpi-label">Low-Stock Alerts</div>
        <div class="kpi-value">${lowRows.length} <span style="font-size:13px;font-weight:600;">SKUs</span></div>
        <div class="kpi-sub">${outCount} out of stock · ${rows.length - lowRows.length} healthy</div>
      </div>
      <div class="kpi-card is-gold">
        <div class="kpi-label">Open Purchase Orders</div>
        <div class="kpi-value">${openPos.length}</div>
        <div class="kpi-sub">${aud(openPoTotal)} incl. GST on order</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Active Supply Network</div>
        <div class="kpi-value">${state.suppliers.length} <span style="font-size:13px;font-weight:600;">vendors</span></div>
        <div class="kpi-sub">${state.quotes.length} active price quotes tracked</div>
      </div>
    `;

    // Low stock list
    const sortedLow = [...lowRows].sort((a, b) => a.daysCover - b.daysCover);
    $('overviewLowStockList').innerHTML = sortedLow.length ? sortedLow.map((r) => `
      <div class="alert-item ${r.isOut || r.daysCover <= 10 ? 'is-critical' : 'is-warn'}">
        <div>
          <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
            <span class="sku-tag">${esc(r.sku)}</span>
            <strong>${esc(r.productName)}</strong>
            <span class="pill ${r.isOut ? 'pill-danger' : 'pill-warn'}">${r.isOut ? 'OUT OF STOCK' : r.daysCover + 'd cover'}</span>
          </div>
          <div style="font-size:12px; color:var(--quiet); margin-top:3px;">
            Available: <strong>${r.available}</strong> · On Order: <strong>${r.onOrder}</strong> · Reorder Pt: ${r.reorder_point} · Par: ${r.par_stock} · Supplier: <strong>${esc(r.supplierName)}</strong>
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-xs" data-reorder-sku="${r.product_id}">Reorder +${r.suggestedReorder} ctns</button>
      </div>
    `).join('') : '<div class="alert-item" style="background:var(--mint-soft); border-color:#B7DEC9;">All SKUs are currently above reorder thresholds.</div>';

    // Open POs
    $('overviewOpenPoList').innerHTML = openPos.length ? openPos.slice(0, 5).map((po) => {
      const sup = supplierById(po.supplier_id);
      const items = state.poItems.filter((i) => Number(i.po_id) === Number(po.id));
      const ord = items.reduce((a, i) => a + num(i.ordered_cartons), 0);
      const rec = items.reduce((a, i) => a + num(i.received_cartons), 0);
      return `
        <div class="alert-item is-info">
          <div>
            <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
              <span class="sku-tag">${esc(po.po_number)}</span>
              <strong>${esc(sup ? sup.name : 'Supplier #' + po.supplier_id)}</strong>
              ${poStatusPill(po.status)}
            </div>
            <div style="font-size:12px; color:var(--quiet); margin-top:3px;">
              ETA: <strong>${fmtDate(po.expected_date)}</strong> · Received ${rec}/${ord} ctns · Total <strong>${aud(po.total_aud)}</strong>
            </div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-primary btn-xs" data-receive-po="${po.id}">Receive</button>
            <button type="button" class="btn btn-outline btn-xs" data-print-po="${po.id}">A4 PO</button>
          </div>
        </div>
      `;
    }).join('') : '<p style="font-size:12.5px; color:var(--quiet);">No open purchase orders at this time.</p>';

    // Margin & compliance watchlist
    const marginRisks = rows.filter((r) => r.margin1Pct < num(r.target_margin_pct, 25));
    const soonDate = new Date(); soonDate.setDate(soonDate.getDate() + 90);
    const compRisks = state.suppliers.filter((s) => !s.fsanz_compliant || (s.compliance_expiry && new Date(s.compliance_expiry) <= soonDate));
    const watchItems = [];
    marginRisks.forEach((r) => {
      watchItems.push(`<div class="alert-item is-warn"><div><span class="sku-tag">${esc(r.sku)}</span> <strong>${esc(r.productName)}</strong> — Tier 1 margin <strong>${pct(r.margin1Pct)}</strong> is below target (${pct(r.target_margin_pct)})</div><button type="button" class="btn btn-outline btn-xs" data-edit-inv="${r.id}">Review Pricing</button></div>`);
    });
    compRisks.forEach((s) => {
      watchItems.push(`<div class="alert-item is-critical"><div><span class="sku-tag">${esc(s.code)}</span> <strong>${esc(s.name)}</strong> — ${!s.fsanz_compliant ? 'FSANZ compliance not verified' : 'Compliance certificate expires ' + fmtDate(s.compliance_expiry)}</div><button type="button" class="btn btn-outline btn-xs" data-edit-sup="${s.id}">Update Cert</button></div>`);
    });
    $('overviewRiskList').innerHTML = watchItems.length ? watchItems.join('') : '<div class="alert-item" style="background:var(--mint-soft); border-color:#B7DEC9;">All SKUs meet target margin and all supplier FSANZ compliance certificates are valid &gt;90 days.</div>';

    // Category valuation bars
    const catMap = {};
    rows.forEach((r) => {
      const k = r.categoryName || 'Other';
      if (!catMap[k]) catMap[k] = { val: 0, ctns: 0 };
      catMap[k].val += r.stockValue;
      catMap[k].ctns += num(r.on_hand_cartons);
    });
    const catList = Object.entries(catMap).sort((a, b) => b[1].val - a[1].val);
    $('overviewCatValuation').innerHTML = catList.map(([name, info]) => {
      const share = totalStockVal > 0 ? (info.val / totalStockVal) * 100 : 0;
      return `
        <div class="cat-bar-row">
          <div class="cat-bar-meta">
            <strong>${esc(name)}</strong>
            <span>${aud(info.val)} · ${info.ctns} ctns (${share.toFixed(0)}%)</span>
          </div>
          <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${Math.max(4, share).toFixed(1)}%;"></div></div>
        </div>
      `;
    }).join('');
  }

  // ---------- 2. PRODUCT MASTER & MARGIN TABLE ----------
  function renderProductMaster(rows) {
    const q = ($('prodSearch')?.value || '').trim().toLowerCase();
    const cat = $('prodCatFilter')?.value || 'all';
    const health = $('prodHealthFilter')?.value || 'all';

    const filtered = rows.filter((r) => {
      if (cat !== 'all' && r.categorySlug !== cat) return false;
      if (health === 'low-stock' && !r.isLow) return false;
      if (health === 'low-margin' && r.margin1Pct >= num(r.target_margin_pct, 25)) return false;
      if (health === 'healthy' && r.margin1Pct < num(r.target_margin_pct, 25)) return false;
      if (q) {
        const hay = `${r.sku} ${r.productName} ${r.warehouse_bin} ${r.supplierName} ${r.supplier_sku} ${r.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $('prodMasterTbody').innerHTML = filtered.map((r) => {
      const pcsPerCtn = num(r.pieces_per_pack, 1) * num(r.packs_per_carton, 1);
      return `
        <tr class="${r.isLow ? 'row-low' : ''}">
          <td>
            <div style="display:flex; align-items:center; gap:6px;"><span class="sku-tag">${esc(r.sku)}</span> <span style="font-size:11px; color:var(--quiet);">${esc(r.categoryName)}</span></div>
            <div style="font-weight:700; color:var(--ink); margin-top:2px;">${esc(r.productName)}</div>
          </td>
          <td>
            <div style="font-weight:600;">${esc(r.warehouse_bin || '—')}</div>
            <div style="font-size:11.5px; color:var(--quiet);">${pcsPerCtn.toLocaleString('en-AU')} pcs/ctn · ${r.cartons_per_pallet} ctn/plt · ${num(r.carton_weight_kg).toFixed(1)}kg</div>
          </td>
          <td>
            <div style="font-weight:600;">${esc(r.supplierName)}</div>
            <div style="font-size:11.5px; color:var(--quiet);">${esc(r.supplier_sku || r.supplierCode)} · ${esc(r.buy_currency)} ${num(r.buy_price_native).toFixed(2)}</div>
          </td>
          <td class="num">
            <strong>${aud(r.landed)}</strong>
            <div style="font-size:11px; color:var(--quiet);">Frt ${aud(r.freight_per_carton_aud)}</div>
          </td>
          <td class="num"><strong>${aud(r.sell1)}</strong></td>
          <td class="num">${aud(r.sell2)}<div style="font-size:11px; color:var(--quiet);">${pct(r.margin2Pct)}</div></td>
          <td class="num">${aud(r.sell3)}<div style="font-size:11px; color:var(--quiet);">${pct(r.margin3Pct)}</div></td>
          <td class="num">
            ${marginPill(r.margin1Pct, r.target_margin_pct)}
            <div style="font-size:11px; color:var(--quiet); margin-top:2px;">+${aud(r.profit1)}/ctn</div>
          </td>
          <td class="num">
            <strong>${r.on_hand_cartons}</strong> / ${r.par_stock}
            <div style="font-size:11px; color:${r.isLow ? 'var(--danger)' : 'var(--quiet)'};">${r.isLow ? 'LOW (≤' + r.reorder_point + ')' : 'RP ' + r.reorder_point}</div>
          </td>
          <td style="white-space:nowrap;">
            <button type="button" class="btn btn-outline btn-xs" data-edit-inv="${r.id}">Cost &amp; Specs</button>
            <button type="button" class="btn btn-outline btn-xs" data-jump-quotes="${r.product_id}">Quotes</button>
          </td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="10" style="text-align:center; padding:26px; color:var(--quiet);">No products match the current filter.</td></tr>';
  }

  // ---------- 3. SUPPLIER DIRECTORY & SCORECARD ----------
  function renderSuppliers(rows) {
    const q = ($('supSearch')?.value || '').trim().toLowerCase();
    const st = $('supStatusFilter')?.value || 'all';
    const tp = $('supTypeFilter')?.value || 'all';

    const filtered = state.suppliers.filter((s) => {
      if (st !== 'all' && s.status !== st) return false;
      if (tp !== 'all' && s.supplier_type !== tp) return false;
      if (q) {
        const hay = `${s.code} ${s.name} ${s.warehouse_location} ${s.abn_tax_id} ${s.primary_contact_name} ${s.country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $('supplierCardsGrid').innerHTML = filtered.map((s) => {
      const avg = ((num(s.rating_delivery) + num(s.rating_quality) + num(s.rating_price)) / 3).toFixed(1);
      const prefSkus = rows.filter((r) => Number(r.preferred_supplier_id) === Number(s.id)).length;
      const quoteCnt = state.quotes.filter((qt) => Number(qt.supplier_id) === Number(s.id)).length;
      const poSpend = state.pos.filter((p) => Number(p.supplier_id) === Number(s.id) && p.status !== 'Cancelled').reduce((a, p) => a + num(p.total_aud), 0);
      const waDigits = cleanPhone(s.primary_contact_phone);
      const statusCls = s.status === 'Preferred' ? 'pill-ok' : (s.status === 'Backup' ? 'pill-gold' : (s.status === 'On Hold' ? 'pill-danger' : 'pill-info'));
      return `
        <article class="supplier-card ${s.status === 'Backup' ? 'is-backup' : ''}">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
            <div>
              <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                <span class="sku-tag">${esc(s.code)}</span>
                <span class="pill ${statusCls}">${esc(s.status)}</span>
                <span class="pill pill-muted">${esc(s.supplier_type)}</span>
              </div>
              <h3 style="font-size:16px; color:var(--emerald-dark); margin-top:6px;">${esc(s.name)}</h3>
              <div style="font-size:12px; color:var(--quiet);">
                ${esc(s.warehouse_location || s.country)} ${s.abn_tax_id ? '· ABN/Tax: ' + esc(s.abn_tax_id) : ''}
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:18px; font-weight:700; color:var(--emerald-dark);"><span class="star">★</span> ${avg}</div>
              <div style="font-size:11px; color:var(--quiet);">${prefSkus} pref SKUs · ${quoteCnt} quotes</div>
            </div>
          </div>

          <div class="supplier-terms">
            <div><span>Currency</span><strong>${esc(s.currency)}</strong></div>
            <div><span>Terms</span><strong>${esc(s.payment_terms)}</strong></div>
            <div><span>Lead Time</span><strong>${num(s.lead_time_days)} days</strong></div>
            <div><span>Incoterms</span><strong>${esc(s.incoterms)}</strong></div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:12px;">
            <div class="score-bar">
              <span>Delivery: <strong>${num(s.rating_delivery).toFixed(1)}</strong></span>
              <span>Quality: <strong>${num(s.rating_quality).toFixed(1)}</strong></span>
              <span>Price: <strong>${num(s.rating_price).toFixed(1)}</strong></span>
              <span>PO Spend: <strong>${aud(poSpend)}</strong></span>
            </div>
            <div>
              ${s.fsanz_compliant
                ? `<span class="pill pill-ok">✓ FSANZ Verified${s.compliance_expiry ? ' · exp ' + fmtDate(s.compliance_expiry) : ''}</span>`
                : '<span class="pill pill-danger">FSANZ Pending</span>'}
            </div>
          </div>

          <div style="background:var(--mint-soft); border:1px solid var(--rule); border-radius:6px; padding:9px 12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div style="font-size:12.5px;">
              <strong>${esc(s.primary_contact_name || 'Account Desk')}</strong>
              ${s.primary_contact_role ? `<span style="color:var(--quiet);"> · ${esc(s.primary_contact_role)}</span>` : ''}
              <div style="font-size:11.5px; color:var(--quiet);">${esc(s.moq_notes || s.notes || '')}</div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${s.primary_contact_phone ? `<a class="btn btn-outline btn-xs" href="tel:${esc(s.primary_contact_phone)}">📞 Call</a>` : ''}
              ${s.primary_contact_email ? `<a class="btn btn-outline btn-xs" href="mailto:${esc(s.primary_contact_email)}">✉ Email</a>` : ''}
              ${waDigits ? `<a class="btn btn-outline btn-xs" href="https://wa.me/${waDigits}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; border-top:1px solid var(--rule); padding-top:10px;">
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-xs" data-new-po-sup="${s.id}">+ Create PO</button>
              <button type="button" class="btn btn-outline btn-xs" data-view-sup-quotes="${s.id}">View Quotes (${quoteCnt})</button>
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-outline btn-xs" data-edit-sup="${s.id}">Edit</button>
              <button type="button" class="btn btn-danger btn-xs" data-del-sup="${s.id}">Delete</button>
            </div>
          </div>
        </article>
      `;
    }).join('') || '<div class="card" style="grid-column:1/-1; text-align:center; color:var(--quiet);">No suppliers found. Click "+ Add Supplier" to create one.</div>';
  }

  // ---------- 4. MULTI-SUPPLIER PRICE COMPARISON MATRIX ----------
  function renderPriceMatrix(rows) {
    const skuF = $('quoteSkuFilter')?.value || 'all';
    const supF = $('quoteSupFilter')?.value || 'all';

    // Group quotes by product_id
    const grouped = {};
    state.quotes.forEach((q) => {
      if (supF !== 'all' && Number(q.supplier_id) !== Number(supF)) return;
      if (skuF !== 'all' && skuF !== 'multi' && Number(q.product_id) !== Number(skuF)) return;
      if (!grouped[q.product_id]) grouped[q.product_id] = [];
      grouped[q.product_id].push(q);
    });

    let entries = Object.entries(grouped);
    if (skuF === 'multi') entries = entries.filter(([, list]) => list.length > 1);
    // Multi-quoted SKUs first so side-by-side comparison stands out
    entries.sort((a, b) => b[1].length - a[1].length || Number(a[0]) - Number(b[0]));

    if (!entries.length) {
      $('priceMatrixWrap').innerHTML = '<div class="card" style="text-align:center; color:var(--quiet);">No supplier quotes match the selected filter. Click "+ Add Supplier Quote" to compare suppliers.</div>';
      return;
    }

    $('priceMatrixWrap').innerHTML = entries.map(([pid, list]) => {
      const inv = rows.find((r) => Number(r.product_id) === Number(pid));
      const prod = productById(pid) || {};
      const sorted = [...list].sort((a, b) => num(a.landed_cost_aud) - num(b.landed_cost_aud));
      const bestCost = num(sorted[0]?.landed_cost_aud);
      const sell1 = inv ? inv.sell1 : 0;

      return `
        <div class="matrix-group">
          <div class="matrix-head">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span class="sku-tag">${esc(prod.sku || 'SKU-' + pid)}</span>
              <strong>${esc(prod.name || 'Product')}</strong>
              <span class="pill ${sorted.length > 1 ? 'pill-gold' : 'pill-muted'}">${sorted.length} supplier quote${sorted.length === 1 ? '' : 's'}</span>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; font-size:12.5px;">
              <span>Tier 1 Sell: <strong>${aud(sell1)}</strong></span>
              <button type="button" class="btn btn-outline btn-xs" data-add-quote-sku="${pid}">+ Compare Another Supplier</button>
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table class="proc-table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Sup. SKU</th>
                  <th class="num">Native Price</th>
                  <th class="num">FX</th>
                  <th class="num">Freight + Duty</th>
                  <th class="num">Landed Cost AUD</th>
                  <th class="num">Tier 1 Margin</th>
                  <th class="num">MOQ / Lead</th>
                  <th>Valid Until</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${sorted.map((q) => {
                  const sup = supplierById(q.supplier_id);
                  const landed = num(q.landed_cost_aud);
                  const isBest = Math.abs(landed - bestCost) < 0.005;
                  const diff = landed - bestCost;
                  const m1 = sell1 > 0 ? ((sell1 - landed) / sell1) * 100 : 0;
                  return `
                    <tr class="${isBest && sorted.length > 1 ? 'row-best' : ''}">
                      <td>
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                          <strong>${esc(sup ? sup.name : 'Supplier #' + q.supplier_id)}</strong>
                          ${q.is_preferred ? '<span class="pill pill-gold">★ Preferred</span>' : ''}
                          ${isBest && sorted.length > 1 ? '<span class="pill pill-ok">Best Cost</span>' : ''}
                        </div>
                        <div style="font-size:11.5px; color:var(--quiet);">${esc(sup ? sup.supplier_type + ' · ' + sup.payment_terms : '')}</div>
                      </td>
                      <td><span class="sku-tag">${esc(q.supplier_sku || '—')}</span></td>
                      <td class="num">${esc(q.currency)} ${num(q.unit_price_native).toFixed(2)}</td>
                      <td class="num">${num(q.fx_rate_to_aud).toFixed(4)}</td>
                      <td class="num">${aud(num(q.freight_per_carton_aud) + num(q.duty_handling_aud))}</td>
                      <td class="num">
                        <strong>${aud(landed)}</strong>
                        ${diff > 0.005 ? `<div style="font-size:11px; color:var(--danger);">+${aud(diff)} vs best</div>` : ''}
                      </td>
                      <td class="num">${sell1 > 0 ? marginPill(m1, inv?.target_margin_pct) : '—'}</td>
                      <td class="num">${q.moq_cartons} ctns · ${q.lead_time_days}d</td>
                      <td>${fmtDate(q.valid_until)}</td>
                      <td style="white-space:nowrap;">
                        ${!q.is_preferred ? `<button type="button" class="btn btn-primary btn-xs" data-set-pref-quote="${q.id}">Set Preferred</button>` : ''}
                        <button type="button" class="btn btn-outline btn-xs" data-edit-quote="${q.id}">Edit</button>
                        <button type="button" class="btn btn-danger btn-xs" data-del-quote="${q.id}">×</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }).join('');
  }

  // ---------- 5. INVENTORY BALANCES, STOCKTAKE & LEDGER ----------
  function renderInventoryBalances(rows) {
    const q = ($('invSearch')?.value || '').trim().toLowerCase();
    const st = $('invStatusFilter')?.value || 'all';

    const filtered = rows.filter((r) => {
      if (st === 'low' && !r.isLow) return false;
      if (st === 'ok' && (r.isLow || r.on_hand_cartons > r.par_stock)) return false;
      if (st === 'over' && r.on_hand_cartons <= r.par_stock) return false;
      if (q) {
        const hay = `${r.sku} ${r.productName} ${r.warehouse_bin} ${r.supplierName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totAvail = filtered.reduce((a, r) => a + r.available, 0);
    const totOnOrd = filtered.reduce((a, r) => a + r.onOrder, 0);
    if ($('invSummaryStrip')) {
      $('invSummaryStrip').textContent = `Showing ${filtered.length} SKUs · ${totAvail} available ctns · ${totOnOrd} ctns on order`;
    }

    $('invBalancesTbody').innerHTML = filtered.map((r) => {
      const statusBadge = r.isOut
        ? '<span class="pill pill-danger">Out of Stock</span>'
        : r.isLow
          ? '<span class="pill pill-warn">Low Stock</span>'
          : r.on_hand_cartons > r.par_stock
            ? '<span class="pill pill-info">Over Par</span>'
            : '<span class="pill pill-ok">Healthy</span>';
      return `
        <tr class="${r.isLow ? 'row-low' : ''}">
          <td><span class="sku-tag">${esc(r.sku)}</span> <strong style="margin-left:4px;">${esc(r.productName)}</strong></td>
          <td>${esc(r.warehouse_bin || '—')}</td>
          <td class="num"><strong>${r.on_hand_cartons}</strong></td>
          <td class="num">${r.reserved_cartons}</td>
          <td class="num"><strong>${r.available}</strong></td>
          <td class="num">${r.onOrder > 0 ? `<span class="pill pill-info">+${r.onOrder}</span>` : '0'}</td>
          <td class="num">${r.reorder_point} / ${r.par_stock}</td>
          <td class="num">${r.daysCover >= 999 ? '—' : r.daysCover + 'd'}</td>
          <td class="num">${r.suggestedReorder > 0 ? `<strong style="color:var(--danger);">${r.suggestedReorder} ctns</strong>` : '—'}</td>
          <td>${statusBadge}</td>
          <td style="white-space:nowrap;">
            <button type="button" class="btn btn-outline btn-xs" data-adjust-sku="${r.product_id}">± Adjust</button>
            ${r.suggestedReorder > 0 ? `<button type="button" class="btn btn-primary btn-xs" data-reorder-sku="${r.product_id}">PO</button>` : ''}
          </td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="11" style="text-align:center; padding:24px; color:var(--quiet);">No inventory items match this filter.</td></tr>';
  }

  function renderStocktake(rows) {
    $('stocktakeTbody').innerHTML = rows.map((r) => {
      const counted = state.stocktakeDraft[r.product_id] !== undefined ? state.stocktakeDraft[r.product_id] : r.on_hand_cartons;
      const diff = num(counted) - num(r.on_hand_cartons);
      const valDiff = diff * r.landed;
      return `
        <tr class="${diff !== 0 ? 'row-best' : ''}">
          <td><span class="sku-tag">${esc(r.sku)}</span> <strong>${esc(r.productName)}</strong></td>
          <td>${esc(r.warehouse_bin || '—')}</td>
          <td class="num">${r.on_hand_cartons}</td>
          <td class="num">
            <input type="number" min="0" class="input stocktake-input" data-st-pid="${r.product_id}" value="${counted}" style="width:92px; text-align:right; font-weight:700;"/>
          </td>
          <td class="num" style="font-weight:700; color:${diff > 0 ? 'var(--emerald)' : (diff < 0 ? 'var(--danger)' : 'var(--quiet)')};">${diff > 0 ? '+' + diff : diff}</td>
          <td class="num" style="font-weight:700; color:${valDiff > 0 ? 'var(--emerald)' : (valDiff < 0 ? 'var(--danger)' : 'var(--quiet)')};">${valDiff >= 0 ? '+' + aud(valDiff) : '-' + aud(Math.abs(valDiff))}</td>
          <td>${fmtDate(r.last_stocktake_at)}</td>
        </tr>
      `;
    }).join('');
    updateStocktakeSummary(rows);
  }

  function updateStocktakeSummary(rows) {
    let changed = 0; let netVal = 0;
    rows.forEach((r) => {
      if (state.stocktakeDraft[r.product_id] === undefined) return;
      const diff = num(state.stocktakeDraft[r.product_id]) - num(r.on_hand_cartons);
      if (diff !== 0) { changed++; netVal += diff * r.landed; }
    });
    if ($('stocktakeSummary')) {
      $('stocktakeSummary').textContent = `${changed} SKU${changed === 1 ? '' : 's'} changed · Net Variance ${netVal >= 0 ? '+' : '-'}${aud(Math.abs(netVal))}`;
    }
  }

  function renderLedger() {
    const skuF = $('ledgerSkuFilter')?.value || 'all';
    const typeF = $('ledgerTypeFilter')?.value || 'all';
    const filtered = state.movements.filter((m) => {
      if (skuF !== 'all' && Number(m.product_id) !== Number(skuF)) return false;
      if (typeF !== 'all' && m.movement_type !== typeF) return false;
      return true;
    });

    $('ledgerTbody').innerHTML = filtered.map((m) => {
      const chg = num(m.qty_change);
      const val = chg * num(m.unit_cost_aud);
      const typeCls = m.movement_type === 'PO Receipt' ? 'pill-ok'
        : m.movement_type === 'Damage / Write-off' ? 'pill-danger'
        : m.movement_type === 'Stocktake' ? 'pill-gold' : 'pill-info';
      return `
        <tr>
          <td style="white-space:nowrap;">${fmtDateTime(m.created_at)}</td>
          <td><span class="sku-tag">${esc(m.sku)}</span></td>
          <td><span class="pill ${typeCls}">${esc(m.movement_type)}</span></td>
          <td class="num" style="font-weight:700; color:${chg >= 0 ? 'var(--emerald)' : 'var(--danger)'};">${chg > 0 ? '+' + chg : chg}</td>
          <td class="num">${m.balance_before} → <strong>${m.balance_after}</strong></td>
          <td class="num">${val >= 0 ? '+' + aud(val) : '-' + aud(Math.abs(val))}</td>
          <td>${esc(m.reference_no || '—')}${m.batch_lot ? `<div style="font-size:11px; color:var(--quiet);">Lot: ${esc(m.batch_lot)}</div>` : ''}</td>
          <td><div>${esc(m.notes || '—')}</div><div style="font-size:11px; color:var(--quiet);">${esc(m.actor_email || '')}</div></td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--quiet);">No stock movements match this filter.</td></tr>';
  }

  // ---------- 6. PURCHASE ORDERS ----------
  function renderPos() {
    const stF = $('poStatusFilter')?.value || 'all';
    const supF = $('poSupFilter')?.value || 'all';
    const filtered = state.pos.filter((p) => {
      if (stF !== 'all' && p.status !== stF) return false;
      if (supF !== 'all' && Number(p.supplier_id) !== Number(supF)) return false;
      return true;
    });

    $('posTbody').innerHTML = filtered.map((po) => {
      const sup = supplierById(po.supplier_id);
      const items = state.poItems.filter((i) => Number(i.po_id) === Number(po.id));
      const ord = items.reduce((a, i) => a + num(i.ordered_cartons), 0);
      const rec = items.reduce((a, i) => a + num(i.received_cartons), 0);
      const canReceive = ['Draft', 'Sent', 'Confirmed', 'Partially Received'].includes(po.status) && rec < ord;
      return `
        <tr>
          <td>
            <span class="sku-tag">${esc(po.po_number)}</span>
            <div style="font-size:11.5px; color:var(--quiet); margin-top:2px;">${items.length} line${items.length === 1 ? '' : 's'}</div>
          </td>
          <td>
            <strong>${esc(sup ? sup.name : 'Supplier #' + po.supplier_id)}</strong>
            <div style="font-size:11.5px; color:var(--quiet);">${esc(po.currency)} · ${esc(po.supplier_ref || 'No supplier ref')}</div>
          </td>
          <td>
            <div>Ord: ${fmtDate(po.order_date)}</div>
            <div style="font-size:11.5px; color:var(--quiet);">ETA: <strong>${fmtDate(po.expected_date)}</strong></div>
          </td>
          <td>
            ${poStatusPill(po.status)}
            ${po.status !== 'Received' ? `
              <div style="margin-top:4px;">
                <select class="select po-status-chg" data-po-id="${po.id}" style="padding:2px 6px; font-size:11px;">
                  ${['Draft', 'Sent', 'Confirmed', 'Cancelled'].map((s) => `<option value="${s}" ${po.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>` : ''}
          </td>
          <td class="num"><strong>${rec}</strong> / ${ord}</td>
          <td class="num">${aud(po.subtotal_aud)}</td>
          <td class="num">${aud(po.gst_aud)}</td>
          <td class="num"><strong>${aud(po.total_aud)}</strong></td>
          <td style="white-space:nowrap;">
            ${canReceive ? `<button type="button" class="btn btn-primary btn-xs" data-receive-po="${po.id}">Receive</button>` : ''}
            <button type="button" class="btn btn-outline btn-xs" data-print-po="${po.id}">A4 Print</button>
            ${po.status === 'Draft' || po.status === 'Cancelled' ? `<button type="button" class="btn btn-danger btn-xs" data-del-po="${po.id}">Del</button>` : ''}
          </td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="9" style="text-align:center; padding:24px; color:var(--quiet);">No purchase orders found. Click "⚡ Auto-Build Reorder PO" or "+ New Manual PO".</td></tr>';
  }

  // ---------- 7. REPORTS & ANALYTICS ----------
  function renderReports(rows) {
    const ranked = [...rows].sort((a, b) => b.margin1Pct - a.margin1Pct);
    $('reportMarginTbody').innerHTML = ranked.map((r) => `
      <tr>
        <td><span class="sku-tag">${esc(r.sku)}</span> ${esc(r.productName)}</td>
        <td class="num">${aud(r.landed)}</td>
        <td class="num">${aud(r.sell1)}</td>
        <td class="num"><strong>+${aud(r.profit1)}</strong></td>
        <td class="num">${marginPill(r.margin1Pct, r.target_margin_pct)}</td>
      </tr>
    `).join('');

    $('reportSupTbody').innerHTML = state.suppliers.map((s) => {
      const prefRows = rows.filter((r) => Number(r.preferred_supplier_id) === Number(s.id));
      const invVal = prefRows.reduce((a, r) => a + r.stockValue, 0);
      const poSpend = state.pos.filter((p) => Number(p.supplier_id) === Number(s.id) && p.status !== 'Cancelled').reduce((a, p) => a + num(p.total_aud), 0);
      const avg = ((num(s.rating_delivery) + num(s.rating_quality) + num(s.rating_price)) / 3).toFixed(1);
      return `
        <tr>
          <td><span class="sku-tag">${esc(s.code)}</span> <strong>${esc(s.name)}</strong></td>
          <td class="num">${prefRows.length}</td>
          <td class="num">${aud(invVal)}</td>
          <td class="num"><strong>${aud(poSpend)}</strong></td>
          <td class="num"><span class="star">★</span> ${avg}</td>
        </tr>
      `;
    }).join('');
  }

  // ---------- MODAL 1: EDIT INVENTORY / MARGIN CALCULATOR ----------
  function calcInvPreview() {
    const buy = num($('invBuyNative').value);
    const fx = num($('invFx').value, 1);
    const freight = num($('invFreight').value);
    const duty = num($('invDuty').value);
    const landed = (buy * fx) + freight + duty;
    const s1 = num($('invSell1').value);
    const s2 = num($('invSell2').value);
    const s3 = num($('invSell3').value);
    const m1 = s1 > 0 ? ((s1 - landed) / s1) * 100 : 0;
    const m2 = s2 > 0 ? ((s2 - landed) / s2) * 100 : 0;
    const m3 = s3 > 0 ? ((s3 - landed) / s3) * 100 : 0;
    $('cpLanded').textContent = aud(landed);
    $('cpM1').textContent = `${pct(m1)} (${aud(s1 - landed)})`;
    $('cpM2').textContent = `${pct(m2)} (${aud(s2 - landed)})`;
    $('cpM3').textContent = `${pct(m3)} (${aud(s3 - landed)})`;
    const pcs = num($('invPcsPack').value, 1) * num($('invPacksCtn').value, 1);
    $('invPackSummary').textContent = `${pcs.toLocaleString('en-AU')} pcs / carton · ${num($('invCtnPallet').value, 1)} ctns / pallet`;
    return landed;
  }

  function openInvModal(invId) {
    clearFormStatus('invFormStatus');
    const existing = invId ? state.inventory.find((i) => Number(i.id) === Number(invId)) : null;

    $('invProductId').innerHTML = state.products.map((p) => `<option value="${p.id}">${esc(p.sku)} — ${esc(p.name)}</option>`).join('');
    $('invSupplierId').innerHTML = '<option value="">— Unassigned —</option>' + state.suppliers.map((s) => `<option value="${s.id}">${esc(s.code)} — ${esc(s.name)} (${esc(s.currency)})</option>`).join('');

    if (existing) {
      $('invModalTitle').textContent = `Edit Specs, Cost & Margin — ${productById(existing.product_id)?.sku || ''}`;
      $('invId').value = existing.id;
      $('invProductId').value = existing.product_id;
      $('invProductId').disabled = true;
      $('invSupplierId').value = existing.preferred_supplier_id || '';
      $('invSupSku').value = existing.supplier_sku || '';
      $('invBin').value = existing.warehouse_bin || '';
      $('invOnHand').value = existing.on_hand_cartons;
      $('invReserved').value = existing.reserved_cartons;
      $('invReorder').value = existing.reorder_point;
      $('invPar').value = existing.par_stock;
      $('invWeekly').value = existing.avg_weekly_usage;
      $('invTargetMargin').value = existing.target_margin_pct;
      $('invPcsPack').value = existing.pieces_per_pack;
      $('invPacksCtn').value = existing.packs_per_carton;
      $('invCtnPallet').value = existing.cartons_per_pallet;
      $('invDims').value = existing.carton_dims_cm || '';
      $('invCbm').value = existing.carton_cbm;
      $('invWeight').value = existing.carton_weight_kg;
      $('invCurrency').value = existing.buy_currency || 'AUD';
      $('invBuyNative').value = existing.buy_price_native;
      $('invFx').value = existing.fx_rate_to_aud;
      $('invFreight').value = existing.freight_per_carton_aud;
      $('invDuty').value = existing.duty_handling_aud;
      $('invSell1').value = existing.sell_tier1_aud;
      $('invSell2').value = existing.sell_tier2_aud;
      $('invSell3').value = existing.sell_tier3_aud;
    } else {
      const mappedSet = new Set(state.inventory.map((i) => Number(i.product_id)));
      const unmapped = state.products.filter((p) => !mappedSet.has(Number(p.id)));
      if (!unmapped.length) {
        toast('All active website products already have inventory & costing records configured!');
        return;
      }
      $('invProductId').innerHTML = unmapped.map((p) => `<option value="${p.id}">${esc(p.sku)} — ${esc(p.name)}</option>`).join('');
      $('invProductId').disabled = false;
      $('invModalTitle').textContent = 'Configure Inventory & Costing for Website Product';
      $('invForm').reset();
      $('invId').value = '';
      $('invFx').value = '1.0000';
      $('invTargetMargin').value = '25';
    }
    calcInvPreview();
    openModal('invModal');
  }

  // ---------- MODAL 2: SUPPLIER CRUD ----------
  function openSupplierModal(supId) {
    clearFormStatus('supFormStatus');
    const s = supId ? supplierById(supId) : null;
    if (s) {
      $('supplierModalTitle').textContent = `Edit Supplier — ${s.code}`;
      $('supId').value = s.id;
      $('supCode').value = s.code;
      $('supName').value = s.name;
      $('supType').value = s.supplier_type;
      $('supAbn').value = s.abn_tax_id || '';
      $('supLocation').value = s.warehouse_location || '';
      $('supCountry').value = s.country || 'Australia';
      $('supCurrency').value = s.currency || 'AUD';
      $('supTerms').value = s.payment_terms || 'Net 30';
      $('supIncoterms').value = s.incoterms || 'Delivered Melbourne';
      $('supLead').value = s.lead_time_days;
      $('supMoq').value = s.moq_notes || '';
      $('supWebsite').value = s.website || '';
      $('supContactName').value = s.primary_contact_name || '';
      $('supContactRole').value = s.primary_contact_role || '';
      $('supContactPhone').value = s.primary_contact_phone || '';
      $('supContactEmail').value = s.primary_contact_email || '';
      $('supStatus').value = s.status || 'Approved';
      $('supRateDel').value = s.rating_delivery;
      $('supRateQual').value = s.rating_quality;
      $('supRatePrice').value = s.rating_price;
      $('supFsanz').checked = Boolean(s.fsanz_compliant);
      $('supCompExpiry').value = s.compliance_expiry || '';
      $('supCompNotes').value = s.compliance_notes || '';
      $('supNotes').value = s.notes || '';
    } else {
      $('supplierModalTitle').textContent = 'Add New Supplier';
      $('supplierForm').reset();
      $('supId').value = '';
      $('supCode').value = `SUP-VIC-${String(state.suppliers.length + 1).padStart(2, '0')}`;
      $('supCountry').value = 'Australia';
      $('supCurrency').value = 'AUD';
      $('supTerms').value = 'Net 30';
      $('supIncoterms').value = 'Delivered Melbourne';
      $('supLead').value = '3';
      $('supRateDel').value = '4.5';
      $('supRateQual').value = '4.5';
      $('supRatePrice').value = '4.5';
      $('supFsanz').checked = true;
    }
    openModal('supplierModal');
  }

  // ---------- MODAL 3: SUPPLIER QUOTE & SET PREFERRED ----------
  function calcQuotePreview() {
    const landed = (num($('qUnitPrice').value) * num($('qFx').value, 1)) + num($('qFreight').value) + num($('qDuty').value);
    $('qLandedPreview').textContent = aud(landed);
    return landed;
  }

  function openQuoteModal(quoteId, presetProductId) {
    clearFormStatus('qFormStatus');
    $('qProductId').innerHTML = state.products.map((p) => `<option value="${p.id}">${esc(p.sku)} — ${esc(p.name)}</option>`).join('');
    $('qSupplierId').innerHTML = state.suppliers.map((s) => `<option value="${s.id}">${esc(s.code)} — ${esc(s.name)} (${esc(s.currency)})</option>`).join('');
    const q = quoteId ? state.quotes.find((x) => Number(x.id) === Number(quoteId)) : null;
    if (q) {
      $('quoteModalTitle').textContent = 'Edit Supplier Quote';
      $('qId').value = q.id;
      $('qProductId').value = q.product_id;
      $('qSupplierId').value = q.supplier_id;
      $('qSupSku').value = q.supplier_sku || '';
      $('qCurrency').value = q.currency;
      $('qUnitPrice').value = q.unit_price_native;
      $('qFx').value = q.fx_rate_to_aud;
      $('qFreight').value = q.freight_per_carton_aud;
      $('qDuty').value = q.duty_handling_aud;
      $('qMoq').value = q.moq_cartons;
      $('qLead').value = q.lead_time_days;
      $('qTerms').value = q.payment_terms || 'Net 30';
      $('qValidUntil').value = q.valid_until || '';
      $('qNotes').value = q.notes || '';
      $('qSetPreferred').checked = Boolean(q.is_preferred);
    } else {
      $('quoteModalTitle').textContent = 'Add Supplier Quote';
      $('quoteForm').reset();
      $('qId').value = '';
      if (presetProductId) $('qProductId').value = presetProductId;
      $('qFx').value = '1.0000';
      $('qMoq').value = '10';
      $('qLead').value = '3';
      $('qTerms').value = 'Net 30';
      $('qValidUntil').value = addDaysIso(120);
      $('qSetPreferred').checked = false;
    }
    calcQuotePreview();
    openModal('quoteModal');
  }

  async function setPreferredQuote(quoteId) {
    const q = state.quotes.find((x) => Number(x.id) === Number(quoteId));
    if (!q) return;
    try {
      const now = new Date().toISOString();
      // 1. Unset preferred on other quotes for same product
      const { error: e1 } = await sb.from('mgpack_supplier_quotes')
        .update({ is_preferred: false, updated_at: now })
        .eq('product_id', q.product_id);
      if (e1) throw e1;
      // 2. Mark selected quote preferred
      const { error: e2 } = await sb.from('mgpack_supplier_quotes')
        .update({ is_preferred: true, updated_at: now })
        .eq('id', q.id);
      if (e2) throw e2;
      // 3. Sync preferred supplier + landed cost onto mgpack_inventory
      const { error: e3 } = await sb.from('mgpack_inventory')
        .update({
          preferred_supplier_id: q.supplier_id,
          supplier_sku: q.supplier_sku || '',
          buy_currency: q.currency,
          buy_price_native: num(q.unit_price_native),
          fx_rate_to_aud: num(q.fx_rate_to_aud, 1),
          freight_per_carton_aud: num(q.freight_per_carton_aud),
          duty_handling_aud: num(q.duty_handling_aud),
          landed_cost_aud: num(q.landed_cost_aud),
          updated_at: now
        })
        .eq('product_id', q.product_id);
      if (e3) throw e3;

      const sup = supplierById(q.supplier_id);
      toast(`Preferred supplier updated to ${sup?.name || 'selected vendor'} (${aud(q.landed_cost_aud)} landed/ctn).`);
      await loadAllData();
    } catch (err) {
      toast('Failed to set preferred supplier: ' + err.message, true);
    }
  }

  // ---------- MODAL 4: STOCK ADJUSTMENT ----------
  function openAdjustModal(presetProductId) {
    clearFormStatus('adjFormStatus');
    $('adjProductId').innerHTML = state.inventory.map((inv) => {
      const p = productById(inv.product_id);
      return `<option value="${inv.product_id}">${esc(p?.sku || 'SKU')} — ${esc(p?.name || '')} (On Hand: ${inv.on_hand_cartons})</option>`;
    }).join('');
    $('adjustForm').reset();
    if (presetProductId) $('adjProductId').value = presetProductId;
    updateAdjustPreview();
    openModal('adjustModal');
  }

  function updateAdjustPreview() {
    const pid = Number($('adjProductId').value);
    const inv = invByProductId(pid);
    const qty = num($('adjQty').value);
    if (!inv) return;
    const after = num(inv.on_hand_cartons) + qty;
    const val = qty * num(inv.landed_cost_aud);
    $('adjPreviewBox').innerHTML = `Current On Hand: <strong>${inv.on_hand_cartons} ctns</strong> → New Balance: <strong style="color:${after < 0 ? 'var(--danger)' : 'var(--emerald-dark)'};">${after} ctns</strong> · Stock Value Impact: <strong>${val >= 0 ? '+' : '-'}${aud(Math.abs(val))}</strong>`;
  }

  // ---------- MODAL 5: MANUAL PO BUILDER ----------
  function nextPoNumber() {
    const yr = new Date().getFullYear();
    const nums = state.pos.map((p) => {
      const m = String(p.po_number || '').match(/(\d+)$/);
      return m ? Number(m[1]) : 0;
    });
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    return `PO-${yr}-${String(next).padStart(4, '0')}`;
  }

  function addPoLineRow(presetPid, presetQty, presetCost) {
    const supId = Number($('poSupplierId').value);
    const pid = presetPid || (state.products[0]?.id || '');
    const q = state.quotes.find((x) => Number(x.product_id) === Number(pid) && Number(x.supplier_id) === supId);
    const inv = invByProductId(pid);
    const cost = presetCost !== undefined ? presetCost : num(q?.landed_cost_aud ?? inv?.landed_cost_aud, 0);
    const qty = presetQty || 10;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <select class="select po-line-sku" style="width:100%;">
          ${state.products.map((p) => `<option value="${p.id}" ${Number(p.id) === Number(pid) ? 'selected' : ''}>${esc(p.sku)} — ${esc(p.name)}</option>`).join('')}
        </select>
      </td>
      <td class="num"><input type="number" min="1" class="input po-line-qty" value="${qty}" style="width:82px; text-align:right;"/></td>
      <td class="num"><input type="number" step="0.01" min="0" class="input po-line-cost" value="${cost.toFixed(2)}" style="width:100px; text-align:right;"/></td>
      <td class="num po-line-total" style="font-weight:700;">${aud(qty * cost)}</td>
      <td><button type="button" class="btn btn-danger btn-xs po-line-rm">×</button></td>
    `;
    $('poLinesTbody').appendChild(tr);
    recalcPoModalTotals();
  }

  function recalcPoModalTotals() {
    let sub = 0;
    $('poLinesTbody').querySelectorAll('tr').forEach((tr) => {
      const qty = num(tr.querySelector('.po-line-qty')?.value);
      const cost = num(tr.querySelector('.po-line-cost')?.value);
      const lt = qty * cost;
      sub += lt;
      const cell = tr.querySelector('.po-line-total');
      if (cell) cell.textContent = aud(lt);
    });
    const freight = num($('poFreight').value);
    const gst = $('poGst').checked ? (sub + freight) * 0.10 : 0;
    const total = sub + freight + gst;
    $('poTotalsSummary').textContent = `Subtotal: ${aud(sub)} · Freight: ${aud(freight)} · GST (10%): ${aud(gst)} · Grand Total: ${aud(total)} AUD`;
    return { sub, freight, gst, total };
  }

  function openNewPoModal(presetSupId, presetLines) {
    clearFormStatus('poFormStatus');
    $('poSupplierId').innerHTML = state.suppliers.map((s) => `<option value="${s.id}">${esc(s.code)} — ${esc(s.name)} (${esc(s.currency)})</option>`).join('');
    $('poForm').reset();
    $('poNumber').value = nextPoNumber();
    $('poOrderDate').value = todayIso();
    if (presetSupId) $('poSupplierId').value = presetSupId;
    const sup = supplierById($('poSupplierId').value);
    $('poExpectedDate').value = addDaysIso(sup?.lead_time_days || 5);
    $('poGst').checked = (sup?.country || 'Australia').toLowerCase() === 'australia';
    $('poDelivery').value = state.settings?.address_full ? `${state.settings.address_full}, Australia` : 'Derrimut Rd, Tarneit VIC 3029, Australia';
    $('poLinesTbody').innerHTML = '';
    if (presetLines && presetLines.length) {
      presetLines.forEach((l) => addPoLineRow(l.product_id, l.qty, l.cost));
    } else {
      addPoLineRow();
    }
    openModal('poModal');
  }

  // ---------- MODAL 6: AUTO-BUILD REORDER PO WIZARD ----------
  function openAutoPoModal() {
    clearFormStatus('autoPoStatus');
    const rows = enrichInventory().filter((r) => r.isLow && r.suggestedReorder > 0);
    const wrap = $('autoPoGroupsWrap');
    if (!rows.length) {
      wrap.innerHTML = '<div class="alert-item" style="background:var(--mint-soft);">All SKUs are healthy! No replenishment POs are needed right now.</div>';
      openModal('autoPoModal');
      return;
    }
    const groups = {};
    rows.forEach((r) => {
      const sid = r.preferred_supplier_id || 'unassigned';
      if (!groups[sid]) groups[sid] = [];
      groups[sid].push(r);
    });

    wrap.innerHTML = Object.entries(groups).map(([sid, items]) => {
      const sup = supplierById(sid);
      const isAu = (sup?.country || 'Australia').toLowerCase() === 'australia';
      const sub = items.reduce((a, r) => a + (r.suggestedReorder * r.landed), 0);
      const gst = isAu ? sub * 0.10 : 0;
      return `
        <div class="matrix-group" data-autopo-sup="${esc(sid)}">
          <div class="matrix-head">
            <div>
              <strong>${esc(sup ? `${sup.code} · ${sup.name}` : 'Unassigned Supplier')}</strong>
              <div style="font-size:12px; color:var(--quiet);">${sup ? `${sup.payment_terms} · Lead ${sup.lead_time_days}d · ${isAu ? '10% AU GST' : 'GST-Free Import'}` : 'Assign a preferred supplier first'}</div>
            </div>
            <div style="display:flex; align-items:center; gap:10px;">
              <span style="font-weight:700; color:var(--emerald-dark);">Est. Total: ${aud(sub + gst)}</span>
              ${sup ? `<button type="button" class="btn btn-primary btn-sm" data-create-autopo="${sup.id}">Create Draft PO (${items.length} SKUs)</button>` : ''}
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table class="proc-table">
              <thead><tr><th>SKU &amp; Product</th><th class="num">Avail / On Order</th><th class="num">Reorder / Par</th><th class="num">Order Cartons</th><th class="num">Unit Cost AUD</th><th class="num">Line Total</th></tr></thead>
              <tbody>
                ${items.map((r) => `
                  <tr data-autopo-row="${r.product_id}">
                    <td><span class="sku-tag">${esc(r.sku)}</span> <strong>${esc(r.productName)}</strong></td>
                    <td class="num">${r.available} / +${r.onOrder}</td>
                    <td class="num">${r.reorder_point} / ${r.par_stock}</td>
                    <td class="num"><input type="number" min="1" class="input autopo-qty" data-pid="${r.product_id}" data-cost="${r.landed}" value="${r.suggestedReorder}" style="width:82px; text-align:right; font-weight:700;"/></td>
                    <td class="num">${aud(r.landed)}</td>
                    <td class="num"><strong>${aud(r.suggestedReorder * r.landed)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }).join('');
    openModal('autoPoModal');
  }

  async function createAutoPoForSupplier(supId) {
    const sup = supplierById(supId);
    const box = document.querySelector(`[data-autopo-sup="${supId}"]`);
    if (!sup || !box) return;
    const lines = [];
    box.querySelectorAll('.autopo-qty').forEach((inp) => {
      const qty = num(inp.value);
      const pid = Number(inp.dataset.pid);
      const cost = num(inp.dataset.cost);
      const prod = productById(pid);
      if (qty > 0 && prod) lines.push({ product_id: pid, sku: prod.sku, product_name: prod.name, ordered_cartons: qty, unit_cost_aud: cost, line_total_aud: qty * cost });
    });
    if (!lines.length) return;
    const isAu = (sup.country || 'Australia').toLowerCase() === 'australia';
    const sub = lines.reduce((a, l) => a + l.line_total_aud, 0);
    const gst = isAu ? Number((sub * 0.10).toFixed(2)) : 0;
    const total = Number((sub + gst).toFixed(2));
    const poNum = nextPoNumber();

    try {
      const { data: poRow, error: poErr } = await sb.from('mgpack_purchase_orders').insert({
        po_number: poNum,
        supplier_id: sup.id,
        status: 'Draft',
        currency: sup.currency || 'AUD',
        fx_rate_to_aud: sup.currency === 'USD' ? 1.54 : 1.0,
        order_date: todayIso(),
        expected_date: addDaysIso(sup.lead_time_days || 5),
        freight_aud: 0,
        gst_applicable: isAu,
        subtotal_aud: Number(sub.toFixed(2)),
        gst_aud: gst,
        total_aud: total,
        delivery_address: state.settings?.address_full ? `${state.settings.address_full}, Australia` : 'Derrimut Rd, Tarneit VIC 3029, Australia',
        notes: 'Auto-generated replenishment PO to restore Par Stock levels.',
        created_by: state.actorEmail
      }).select().single();
      if (poErr) throw poErr;

      const { error: itemErr } = await sb.from('mgpack_po_items').insert(
        lines.map((l) => ({ ...l, po_id: poRow.id }))
      );
      if (itemErr) throw itemErr;

      toast(`Created Draft ${poNum} for ${sup.name} (${aud(total)} AUD).`);
      closeModal('autoPoModal');
      switchWorkspace('pos');
      await loadAllData();
    } catch (err) {
      setFormStatus('autoPoStatus', false, 'Failed to create PO: ' + err.message);
    }
  }

  // ---------- MODAL 7: GOODS RECEIVING ----------
  function openReceiveModal(poId) {
    clearFormStatus('receiveFormStatus');
    const po = state.pos.find((p) => Number(p.id) === Number(poId));
    if (!po) return;
    const sup = supplierById(po.supplier_id);
    const items = state.poItems.filter((i) => Number(i.po_id) === Number(po.id));
    $('recPoId').value = po.id;
    $('receiveModalTitle').textContent = `Receive Goods — ${po.po_number}`;
    $('recPoSummary').innerHTML = `Supplier: <strong>${esc(sup?.name || 'Supplier')}</strong> · Order Date: ${fmtDate(po.order_date)} · Enter partial or full cartons received below. Receiving automatically increments warehouse stock and writes to the Stock Movement Audit Ledger.`;
    $('recNotes').value = '';
    const defaultLot = `LOT-${todayIso().replace(/-/g, '').slice(2)}`;
    $('receiveLinesTbody').innerHTML = items.map((it) => {
      const rem = Math.max(0, num(it.ordered_cartons) - num(it.received_cartons));
      return `
        <tr data-rec-item="${it.id}" data-rec-pid="${it.product_id}" data-rec-sku="${esc(it.sku)}" data-rec-cost="${num(it.unit_cost_aud)}" data-rec-prev="${num(it.received_cartons)}" data-rec-ord="${num(it.ordered_cartons)}">
          <td><span class="sku-tag">${esc(it.sku)}</span> <strong>${esc(it.product_name)}</strong></td>
          <td class="num">${it.ordered_cartons}</td>
          <td class="num">${it.received_cartons}</td>
          <td class="num"><strong>${rem}</strong></td>
          <td class="num"><input type="number" min="0" max="${rem + 50}" class="input rec-qty-inp" value="${rem}" style="width:90px; text-align:right; font-weight:700;" ${rem === 0 ? 'disabled' : ''}/></td>
          <td><input type="text" class="input rec-lot-inp" value="${esc(it.batch_lot || defaultLot)}" style="width:140px;"/></td>
        </tr>
      `;
    }).join('');
    openModal('receiveModal');
  }

  // ---------- MODAL 8: PRINTABLE A4 PURCHASE ORDER ----------
  function openPrintPoModal(poId) {
    const po = state.pos.find((p) => Number(p.id) === Number(poId));
    if (!po) return;
    const sup = supplierById(po.supplier_id) || {};
    const items = state.poItems.filter((i) => Number(i.po_id) === Number(po.id));
    const addr = state.settings?.address_full || 'Derrimut Rd, Tarneit VIC 3029';
    const phone = state.settings?.phone_display || '0433 283 181';
    const email = state.settings?.email || 'contact@mgpack.com.au';

    $('poPrintSheet').innerHTML = `
      <div class="po-doc-top">
        <div>
          <img src="../assets/brand/logo-light.svg" alt="MG. Pack" style="height:38px; margin-bottom:6px;" onerror="this.style.display='none'"/>
          <div style="font-size:18px; font-weight:700; color:#093226;">MG. Pack Wholesale Packaging</div>
          <div style="font-size:12px; color:#5B6B63;">${esc(addr)}, Australia · Tel: ${esc(phone)} · ${esc(email)}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:11px; font-weight:700; letter-spacing:0.1em; text-transform:uppercase; color:#8C6A14;">Official Purchase Order</div>
          <div style="font-size:24px; font-weight:700; color:#093226;">${esc(po.po_number)}</div>
          <div style="font-size:12px; color:#5B6B63;">Status: <strong>${esc(po.status)}</strong> · Currency: <strong>${esc(po.currency)}</strong></div>
        </div>
      </div>

      <div class="po-doc-grid">
        <div class="po-box">
          <div style="font-size:10.5px; text-transform:uppercase; font-weight:700; color:#8C6A14; margin-bottom:4px;">Vendor / Supplier</div>
          <div style="font-size:14px; font-weight:700; color:#093226;">${esc(sup.name || 'Supplier')}</div>
          <div>${esc(sup.warehouse_location || sup.country || '')}</div>
          ${sup.abn_tax_id ? `<div>ABN / Tax ID: ${esc(sup.abn_tax_id)}</div>` : ''}
          <div>Attn: ${esc(sup.primary_contact_name || 'Sales Desk')} ${sup.primary_contact_email ? '· ' + esc(sup.primary_contact_email) : ''}</div>
          <div>Terms: ${esc(sup.payment_terms || 'Net 30')} · Incoterms: ${esc(sup.incoterms || 'Delivered Melbourne')}</div>
        </div>
        <div class="po-box">
          <div style="font-size:10.5px; text-transform:uppercase; font-weight:700; color:#8C6A14; margin-bottom:4px;">Ship To &amp; Order Details</div>
          <div style="font-size:14px; font-weight:700; color:#093226;">MG. Pack Melbourne Warehouse</div>
          <div>${esc(po.delivery_address || addr)}</div>
          <div>Order Date: <strong>${fmtDate(po.order_date)}</strong> · Expected ETA: <strong>${fmtDate(po.expected_date)}</strong></div>
          <div>Receiver Contact: Ziaur Rahman, Mohammad (${esc(phone)})</div>
          ${po.supplier_ref ? `<div>Supplier Ref: ${esc(po.supplier_ref)}</div>` : ''}
        </div>
      </div>

      <table class="proc-table" style="border:1px solid #CCC6B8;">
        <thead>
          <tr><th>#</th><th>MG. Pack SKU</th><th>Product Description</th><th class="num">Cartons</th><th class="num">Unit Cost (AUD)</th><th class="num">Line Total (AUD)</th></tr>
        </thead>
        <tbody>
          ${items.map((it, idx) => `
            <tr>
              <td>${idx + 1}</td>
              <td><span class="sku-tag">${esc(it.sku)}</span></td>
              <td><strong>${esc(it.product_name)}</strong></td>
              <td class="num">${it.ordered_cartons}</td>
              <td class="num">${aud(it.unit_cost_aud)}</td>
              <td class="num"><strong>${aud(it.line_total_aud)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:20px; margin-top:16px; flex-wrap:wrap;">
        <div style="flex:1; min-width:240px; font-size:12px; color:#5B6B63;">
          <strong style="color:#093226;">Delivery &amp; Compliance Instructions:</strong><br/>
          ${esc(po.notes || 'Please quote PO number on all delivery dockets and tax invoices. All food-contact packaging must comply with FSANZ standards.')}
        </div>
        <div class="po-totals">
          <div class="po-totals-row"><span>Subtotal (Ex GST)</span><strong>${aud(po.subtotal_aud)}</strong></div>
          <div class="po-totals-row"><span>Freight / Delivery</span><strong>${aud(po.freight_aud)}</strong></div>
          <div class="po-totals-row"><span>GST (10% AU)</span><strong>${aud(po.gst_aud)}</strong></div>
          <div class="po-totals-row is-grand"><span>Total Payable (AUD)</span><span>${aud(po.total_aud)}</span></div>
        </div>
      </div>

      <div style="margin-top:26px; padding-top:12px; border-top:1px solid #E3DFD5; display:flex; justify-content:space-between; font-size:11.5px; color:#5B6B63;">
        <span>Authorised By: Ziaur Rahman, Mohammad — Manager, MG. Pack</span>
        <span>Generated ${fmtDate(new Date().toISOString())} · mgpack.com.au</span>
      </div>
    `;

    const summaryText = `Purchase Order ${po.po_number} from MG. Pack\nSupplier: ${sup.name || ''}\nETA: ${fmtDate(po.expected_date)}\n` +
      items.map((i) => `- ${i.sku} (${i.product_name}): ${i.ordered_cartons} ctns @ ${aud(i.unit_cost_aud)}`).join('\n') +
      `\nTotal: ${aud(po.total_aud)} AUD\nDeliver to: ${po.delivery_address}`;
    $('btnEmailPo').href = `mailto:${encodeURIComponent(sup.primary_contact_email || '')}?subject=${encodeURIComponent(`Purchase Order ${po.po_number} — MG. Pack`)}&body=${encodeURIComponent(summaryText)}`;
    const wa = cleanPhone(sup.primary_contact_phone);
    $('btnWhatsappPo').href = `https://wa.me/${wa}?text=${encodeURIComponent(summaryText)}`;
    openModal('printPoModal');
  }

  // ---------- CSV EXPORTS ----------
  function downloadCsv(filename, headers, rows) {
    const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [headers.map(csvCell).join(',')].concat(rows.map((r) => r.map(csvCell).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Downloaded ${filename}`);
  }

  function exportInventoryCsv() {
    const rows = enrichInventory();
    downloadCsv(
      `mgpack-inventory-valuation-${todayIso()}.csv`,
      ['SKU', 'Product Name', 'Category', 'Warehouse Bin', 'Preferred Supplier', 'Supplier SKU', 'On Hand Ctns', 'Reserved', 'Available', 'On Order', 'Reorder Pt', 'Par Stock', 'Pcs/Pack', 'Packs/Ctn', 'Ctns/Pallet', 'CBM', 'Weight kg', 'Buy Currency', 'Buy Native', 'FX', 'Freight AUD', 'Duty AUD', 'Landed Cost AUD', 'Tier 1 AUD', 'Tier 2 AUD', 'Tier 3 AUD', 'Tier 1 Margin %', 'Stock Value AUD'],
      rows.map((r) => [
        r.sku, r.productName, r.categoryName, r.warehouse_bin, r.supplierName, r.supplier_sku,
        r.on_hand_cartons, r.reserved_cartons, r.available, r.onOrder, r.reorder_point, r.par_stock,
        r.pieces_per_pack, r.packs_per_carton, r.cartons_per_pallet, r.carton_cbm, r.carton_weight_kg,
        r.buy_currency, r.buy_price_native, r.fx_rate_to_aud, r.freight_per_carton_aud, r.duty_handling_aud,
        r.landed.toFixed(2), r.sell1.toFixed(2), r.sell2.toFixed(2), r.sell3.toFixed(2),
        r.margin1Pct.toFixed(1), r.stockValue.toFixed(2)
      ])
    );
  }

  function exportQuotesCsv() {
    downloadCsv(
      `mgpack-supplier-price-matrix-${todayIso()}.csv`,
      ['SKU', 'Product Name', 'Supplier Code', 'Supplier Name', 'Supplier SKU', 'Currency', 'Native Price', 'FX Rate', 'Freight AUD', 'Duty AUD', 'Landed Cost AUD', 'MOQ Ctns', 'Lead Days', 'Terms', 'Valid Until', 'Preferred'],
      state.quotes.map((q) => {
        const p = productById(q.product_id) || {};
        const s = supplierById(q.supplier_id) || {};
        return [
          p.sku, p.name, s.code, s.name, q.supplier_sku, q.currency, q.unit_price_native, q.fx_rate_to_aud,
          q.freight_per_carton_aud, q.duty_handling_aud, q.landed_cost_aud, q.moq_cartons, q.lead_time_days,
          q.payment_terms, q.valid_until || '', q.is_preferred ? 'YES' : 'NO'
        ];
      })
    );
  }

  function exportLedgerCsv() {
    downloadCsv(
      `mgpack-stock-ledger-${todayIso()}.csv`,
      ['Timestamp', 'SKU', 'Movement Type', 'Qty Change', 'Balance Before', 'Balance After', 'Unit Cost AUD', 'Value Impact AUD', 'Reference No', 'Batch Lot', 'Actor', 'Notes'],
      state.movements.map((m) => [
        m.created_at, m.sku, m.movement_type, m.qty_change, m.balance_before, m.balance_after,
        num(m.unit_cost_aud).toFixed(2), (num(m.qty_change) * num(m.unit_cost_aud)).toFixed(2),
        m.reference_no || '', m.batch_lot || '', m.actor_email || '', m.notes || ''
      ])
    );
  }

  function exportPosCsv() {
    downloadCsv(
      `mgpack-purchase-orders-${todayIso()}.csv`,
      ['PO Number', 'Order Date', 'Expected ETA', 'Status', 'Supplier Code', 'Supplier Name', 'Supplier ABN', 'Currency', 'Subtotal AUD', 'Freight AUD', 'GST AUD', 'Total AUD', 'Notes'],
      state.pos.map((po) => {
        const s = supplierById(po.supplier_id) || {};
        return [
          po.po_number, po.order_date, po.expected_date || '', po.status, s.code, s.name, s.abn_tax_id || '',
          po.currency, num(po.subtotal_aud).toFixed(2), num(po.freight_aud).toFixed(2), num(po.gst_aud).toFixed(2),
          num(po.total_aud).toFixed(2), po.notes || ''
        ];
      })
    );
  }

  // ---------- NAVIGATION & EVENT BINDINGS ----------
  function switchWorkspace(ws) {
    document.querySelectorAll('.ws-tab').forEach((t) => t.classList.toggle('is-active', t.dataset.ws === ws));
    document.querySelectorAll('.ws-panel').forEach((p) => p.classList.toggle('is-active', p.id === `ws-${ws}`));
  }

  function switchInvSubView(view) {
    state.invSubView = view;
    document.querySelectorAll('[data-inv-view]').forEach((b) => b.classList.toggle('is-active', b.dataset.invView === view));
    ['balances', 'stocktake', 'ledger'].forEach((v) => {
      const el = $(`invView-${v}`);
      if (el) el.style.display = v === view ? 'block' : 'none';
    });
  }

  function bindEvents() {
    document.querySelectorAll('.ws-tab').forEach((btn) => btn.addEventListener('click', () => switchWorkspace(btn.dataset.ws)));
    document.querySelectorAll('[data-jump]').forEach((btn) => btn.addEventListener('click', () => switchWorkspace(btn.dataset.jump)));
    document.querySelectorAll('[data-inv-view]').forEach((btn) => btn.addEventListener('click', () => switchInvSubView(btn.dataset.invView)));
    document.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', () => closeModal(btn.dataset.close)));

    $('btnRefreshAll')?.addEventListener('click', loadAllData);
    $('btnTopAutoPo')?.addEventListener('click', openAutoPoModal);
    $('btnOverviewAutoPo')?.addEventListener('click', openAutoPoModal);
    $('btnPoAutoBuild')?.addEventListener('click', openAutoPoModal);

    // Quick action strip
    document.querySelectorAll('[data-quick]').forEach((btn) => btn.addEventListener('click', () => {
      const act = btn.dataset.quick;
      if (act === 'auto-po') openAutoPoModal();
      if (act === 'new-po') openNewPoModal();
      if (act === 'new-supplier') openSupplierModal();
      if (act === 'new-quote') openQuoteModal();
      if (act === 'adjust-stock') openAdjustModal();
      if (act === 'stocktake') { switchWorkspace('inventory'); switchInvSubView('stocktake'); }
    }));

    // Filters
    ['prodSearch', 'prodCatFilter', 'prodHealthFilter'].forEach((id) => $(id)?.addEventListener('input', () => renderProductMaster(enrichInventory())));
    ['supSearch', 'supStatusFilter', 'supTypeFilter'].forEach((id) => $(id)?.addEventListener('input', () => renderSuppliers(enrichInventory())));
    ['quoteSkuFilter', 'quoteSupFilter'].forEach((id) => $(id)?.addEventListener('change', () => renderPriceMatrix(enrichInventory())));
    ['invSearch', 'invStatusFilter'].forEach((id) => $(id)?.addEventListener('input', () => renderInventoryBalances(enrichInventory())));
    ['ledgerSkuFilter', 'ledgerTypeFilter'].forEach((id) => $(id)?.addEventListener('change', renderLedger));
    ['poStatusFilter', 'poSupFilter'].forEach((id) => $(id)?.addEventListener('change', renderPos));

    // Toolbar buttons
    $('btnAddUnmappedInv')?.addEventListener('click', () => openInvModal(null));
    $('btnNewSupplier')?.addEventListener('click', () => openSupplierModal(null));
    $('btnNewQuote')?.addEventListener('click', () => openQuoteModal(null, null));
    $('btnOpenAdjustModal')?.addEventListener('click', () => openAdjustModal(null));
    $('btnNewPo')?.addEventListener('click', () => openNewPoModal(null, null));

    // CSV buttons
    $('btnExportProductsCsv')?.addEventListener('click', exportInventoryCsv);
    $('btnCsvInv')?.addEventListener('click', exportInventoryCsv);
    $('btnExportQuotesCsv')?.addEventListener('click', exportQuotesCsv);
    $('btnCsvQuotes')?.addEventListener('click', exportQuotesCsv);
    $('btnExportLedgerCsv')?.addEventListener('click', exportLedgerCsv);
    $('btnCsvLedger')?.addEventListener('click', exportLedgerCsv);
    $('btnCsvPos')?.addEventListener('click', exportPosCsv);
    $('btnTriggerPrintPo')?.addEventListener('click', () => window.print());

    // Live margin calculator inputs
    ['invBuyNative', 'invFx', 'invFreight', 'invDuty', 'invSell1', 'invSell2', 'invSell3', 'invPcsPack', 'invPacksCtn', 'invCtnPallet'].forEach((id) => {
      $(id)?.addEventListener('input', calcInvPreview);
    });
    $('btnAutoCalcTiers')?.addEventListener('click', () => {
      const landed = calcInvPreview();
      const target = Math.min(80, Math.max(5, num($('invTargetMargin').value, 25))) / 100;
      const t1 = landed / (1 - target);
      const t2 = landed / (1 - Math.max(0.05, target - 0.04));
      const t3 = landed / (1 - Math.max(0.05, target - 0.08));
      $('invSell1').value = (Math.ceil(t1 * 2) / 2).toFixed(2);
      $('invSell2').value = (Math.ceil(t2 * 2) / 2).toFixed(2);
      $('invSell3').value = (Math.ceil(t3 * 2) / 2).toFixed(2);
      calcInvPreview();
    });

    // Live quote preview
    ['qUnitPrice', 'qFx', 'qFreight', 'qDuty'].forEach((id) => $(id)?.addEventListener('input', calcQuotePreview));
    $('qSupplierId')?.addEventListener('change', () => {
      const s = supplierById($('qSupplierId').value);
      if (s && !$('qId').value) {
        $('qCurrency').value = s.currency || 'AUD';
        $('qFx').value = s.currency === 'USD' ? '1.5400' : '1.0000';
        $('qLead').value = s.lead_time_days || 3;
        $('qTerms').value = s.payment_terms || 'Net 30';
        calcQuotePreview();
      }
    });

    // Stock adjustment live preview
    $('adjProductId')?.addEventListener('change', updateAdjustPreview);
    $('adjQty')?.addEventListener('input', updateAdjustPreview);

    // PO Modal live totals & dynamic lines
    $('btnAddPoLine')?.addEventListener('click', () => addPoLineRow());
    $('poFreight')?.addEventListener('input', recalcPoModalTotals);
    $('poGst')?.addEventListener('change', recalcPoModalTotals);
    $('poSupplierId')?.addEventListener('change', () => {
      const s = supplierById($('poSupplierId').value);
      if (s) {
        $('poExpectedDate').value = addDaysIso(s.lead_time_days || 5);
        $('poGst').checked = (s.country || 'Australia').toLowerCase() === 'australia';
        recalcPoModalTotals();
      }
    });
    $('poLinesTbody')?.addEventListener('input', recalcPoModalTotals);
    $('poLinesTbody')?.addEventListener('change', (e) => {
      if (e.target.classList.contains('po-line-sku')) {
        const tr = e.target.closest('tr');
        const pid = Number(e.target.value);
        const supId = Number($('poSupplierId').value);
        const q = state.quotes.find((x) => Number(x.product_id) === pid && Number(x.supplier_id) === supId);
        const inv = invByProductId(pid);
        tr.querySelector('.po-line-cost').value = num(q?.landed_cost_aud ?? inv?.landed_cost_aud, 0).toFixed(2);
        recalcPoModalTotals();
      }
    });
    $('poLinesTbody')?.addEventListener('click', (e) => {
      if (e.target.classList.contains('po-line-rm')) {
        if ($('poLinesTbody').querySelectorAll('tr').length > 1) {
          e.target.closest('tr').remove();
          recalcPoModalTotals();
        }
      }
    });

    // Stocktake inputs & batch post
    $('stocktakeTbody')?.addEventListener('input', (e) => {
      if (!e.target.classList.contains('stocktake-input')) return;
      const pid = Number(e.target.dataset.stPid);
      state.stocktakeDraft[pid] = Math.max(0, num(e.target.value));
      const rows = enrichInventory();
      const row = rows.find((r) => Number(r.product_id) === pid);
      if (row) {
        const diff = state.stocktakeDraft[pid] - num(row.on_hand_cartons);
        const val = diff * row.landed;
        const tr = e.target.closest('tr');
        tr.classList.toggle('row-best', diff !== 0);
        tr.children[4].textContent = diff > 0 ? '+' + diff : String(diff);
        tr.children[4].style.color = diff > 0 ? 'var(--emerald)' : (diff < 0 ? 'var(--danger)' : 'var(--quiet)');
        tr.children[5].textContent = (val >= 0 ? '+' : '-') + aud(Math.abs(val));
        tr.children[5].style.color = val > 0 ? 'var(--emerald)' : (val < 0 ? 'var(--danger)' : 'var(--quiet)');
      }
      updateStocktakeSummary(rows);
    });
    $('btnResetStocktake')?.addEventListener('click', () => {
      state.stocktakeDraft = {};
      renderStocktake(enrichInventory());
    });
    $('btnPostStocktake')?.addEventListener('click', async () => {
      const rows = enrichInventory();
      const changes = rows.filter((r) => state.stocktakeDraft[r.product_id] !== undefined && num(state.stocktakeDraft[r.product_id]) !== num(r.on_hand_cartons));
      if (!changes.length) { toast('No carton counts changed in stocktake.'); return; }
      const btn = $('btnPostStocktake');
      btn.disabled = true; btn.textContent = 'Posting…';
      try {
        const now = new Date().toISOString();
        const ref = `ST-${todayIso().replace(/-/g, '')}`;
        for (const r of changes) {
          const after = num(state.stocktakeDraft[r.product_id]);
          const before = num(r.on_hand_cartons);
          const diff = after - before;
          const { error: uErr } = await sb.from('mgpack_inventory')
            .update({ on_hand_cartons: after, last_stocktake_at: now, updated_at: now })
            .eq('id', r.id);
          if (uErr) throw uErr;
          const { error: mErr } = await sb.from('mgpack_stock_movements').insert({
            product_id: r.product_id,
            sku: r.sku,
            movement_type: 'Stocktake',
            qty_change: diff,
            balance_before: before,
            balance_after: after,
            unit_cost_aud: r.landed,
            reference_no: ref,
            notes: `Warehouse physical stocktake count (${before} → ${after} ctns)`,
            actor_email: state.actorEmail
          });
          if (mErr) throw mErr;
        }
        state.stocktakeDraft = {};
        toast(`Posted stocktake adjustments for ${changes.length} SKU(s) under ${ref}.`);
        await loadAllData();
      } catch (err) {
        toast('Stocktake error: ' + err.message, true);
      } finally {
        btn.disabled = false; btn.textContent = 'Post Stocktake Adjustments';
      }
    });

    // Global delegated clicks (tables & cards)
    document.body.addEventListener('click', async (e) => {
      const t = e.target.closest('button');
      if (!t) return;

      if (t.dataset.editInv) openInvModal(t.dataset.editInv);
      if (t.dataset.jumpQuotes) {
        $('quoteSkuFilter').value = t.dataset.jumpQuotes;
        renderPriceMatrix(enrichInventory());
        switchWorkspace('quotes');
      }
      if (t.dataset.editSup) openSupplierModal(t.dataset.editSup);
      if (t.dataset.delSup) {
        if (!confirm('Delete this supplier? Linked quotes will also be removed.')) return;
        const { error } = await sb.from('mgpack_suppliers').delete().eq('id', t.dataset.delSup);
        if (error) { toast('Cannot delete supplier (may be linked to existing POs): ' + error.message, true); return; }
        toast('Supplier deleted.');
        await loadAllData();
      }
      if (t.dataset.viewSupQuotes) {
        $('quoteSkuFilter').value = 'all';
        $('quoteSupFilter').value = t.dataset.viewSupQuotes;
        renderPriceMatrix(enrichInventory());
        switchWorkspace('quotes');
      }
      if (t.dataset.newPoSup) openNewPoModal(t.dataset.newPoSup, null);
      if (t.dataset.addQuoteSku) openQuoteModal(null, t.dataset.addQuoteSku);
      if (t.dataset.editQuote) openQuoteModal(t.dataset.editQuote, null);
      if (t.dataset.setPrefQuote) await setPreferredQuote(t.dataset.setPrefQuote);
      if (t.dataset.delQuote) {
        if (!confirm('Remove this supplier quote?')) return;
        const { error } = await sb.from('mgpack_supplier_quotes').delete().eq('id', t.dataset.delQuote);
        if (error) { toast(error.message, true); return; }
        toast('Quote removed.');
        await loadAllData();
      }
      if (t.dataset.adjustSku) openAdjustModal(t.dataset.adjustSku);
      if (t.dataset.reorderSku) {
        const row = enrichInventory().find((r) => Number(r.product_id) === Number(t.dataset.reorderSku));
        if (row) openNewPoModal(row.preferred_supplier_id, [{ product_id: row.product_id, qty: Math.max(1, row.suggestedReorder || 20), cost: row.landed }]);
      }
      if (t.dataset.createAutopo) await createAutoPoForSupplier(Number(t.dataset.createAutopo));
      if (t.dataset.receivePo) openReceiveModal(t.dataset.receivePo);
      if (t.dataset.printPo) openPrintPoModal(t.dataset.printPo);
      if (t.dataset.delPo) {
        if (!confirm('Delete this Draft/Cancelled Purchase Order permanently?')) return;
        const { error } = await sb.from('mgpack_purchase_orders').delete().eq('id', t.dataset.delPo);
        if (error) { toast(error.message, true); return; }
        toast('Purchase Order deleted.');
        await loadAllData();
      }
    });

    // Quick PO status dropdown change
    $('posTbody')?.addEventListener('change', async (e) => {
      if (!e.target.classList.contains('po-status-chg')) return;
      const id = e.target.dataset.poId;
      const status = e.target.value;
      const { error } = await sb.from('mgpack_purchase_orders').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) { toast('Status update failed: ' + error.message, true); return; }
      toast(`PO status updated to ${status}.`);
      await loadAllData();
    });

    // FORM SUBMITS
    $('invForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFormStatus('invFormStatus');
      const landed = calcInvPreview();
      const payload = {
        product_id: Number($('invProductId').value),
        preferred_supplier_id: $('invSupplierId').value ? Number($('invSupplierId').value) : null,
        supplier_sku: $('invSupSku').value.trim(),
        warehouse_bin: $('invBin').value.trim(),
        on_hand_cartons: num($('invOnHand').value),
        reserved_cartons: num($('invReserved').value),
        reorder_point: num($('invReorder').value),
        par_stock: num($('invPar').value),
        avg_weekly_usage: num($('invWeekly').value),
        target_margin_pct: num($('invTargetMargin').value),
        pieces_per_pack: num($('invPcsPack').value, 1),
        packs_per_carton: num($('invPacksCtn').value, 1),
        cartons_per_pallet: num($('invCtnPallet').value, 1),
        carton_dims_cm: $('invDims').value.trim(),
        carton_cbm: num($('invCbm').value),
        carton_weight_kg: num($('invWeight').value),
        buy_currency: $('invCurrency').value,
        buy_price_native: num($('invBuyNative').value),
        fx_rate_to_aud: num($('invFx').value, 1),
        freight_per_carton_aud: num($('invFreight').value),
        duty_handling_aud: num($('invDuty').value),
        landed_cost_aud: Number(landed.toFixed(2)),
        sell_tier1_aud: num($('invSell1').value),
        sell_tier2_aud: num($('invSell2').value),
        sell_tier3_aud: num($('invSell3').value),
        updated_at: new Date().toISOString()
      };
      const id = $('invId').value;
      const { error } = id
        ? await sb.from('mgpack_inventory').update(payload).eq('id', id)
        : await sb.from('mgpack_inventory').insert(payload);
      if (error) { setFormStatus('invFormStatus', false, error.message); return; }
      closeModal('invModal');
      toast('Product inventory specs, landed cost & wholesale tiers saved.');
      await loadAllData();
    });

    $('supplierForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFormStatus('supFormStatus');
      const payload = {
        code: $('supCode').value.trim().toUpperCase(),
        name: $('supName').value.trim(),
        supplier_type: $('supType').value,
        abn_tax_id: $('supAbn').value.trim(),
        warehouse_location: $('supLocation').value.trim(),
        country: $('supCountry').value.trim(),
        currency: $('supCurrency').value,
        payment_terms: $('supTerms').value.trim(),
        incoterms: $('supIncoterms').value.trim(),
        lead_time_days: num($('supLead').value, 3),
        moq_notes: $('supMoq').value.trim(),
        website: $('supWebsite').value.trim(),
        primary_contact_name: $('supContactName').value.trim(),
        primary_contact_role: $('supContactRole').value.trim(),
        primary_contact_phone: $('supContactPhone').value.trim(),
        primary_contact_email: $('supContactEmail').value.trim(),
        status: $('supStatus').value,
        rating_delivery: num($('supRateDel').value, 4.5),
        rating_quality: num($('supRateQual').value, 4.5),
        rating_price: num($('supRatePrice').value, 4.5),
        fsanz_compliant: $('supFsanz').checked,
        compliance_expiry: $('supCompExpiry').value || null,
        compliance_notes: $('supCompNotes').value.trim(),
        notes: $('supNotes').value.trim(),
        updated_at: new Date().toISOString()
      };
      const id = $('supId').value;
      const { error } = id
        ? await sb.from('mgpack_suppliers').update(payload).eq('id', id)
        : await sb.from('mgpack_suppliers').insert(payload);
      if (error) { setFormStatus('supFormStatus', false, error.message); return; }
      closeModal('supplierModal');
      toast(`Supplier ${payload.code} saved.`);
      await loadAllData();
    });

    $('quoteForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFormStatus('qFormStatus');
      const landed = calcQuotePreview();
      const setPref = $('qSetPreferred').checked;
      const payload = {
        product_id: Number($('qProductId').value),
        supplier_id: Number($('qSupplierId').value),
        supplier_sku: $('qSupSku').value.trim(),
        currency: $('qCurrency').value,
        unit_price_native: num($('qUnitPrice').value),
        fx_rate_to_aud: num($('qFx').value, 1),
        freight_per_carton_aud: num($('qFreight').value),
        duty_handling_aud: num($('qDuty').value),
        landed_cost_aud: Number(landed.toFixed(2)),
        moq_cartons: num($('qMoq').value, 10),
        lead_time_days: num($('qLead').value, 3),
        payment_terms: $('qTerms').value.trim(),
        valid_until: $('qValidUntil').value || null,
        notes: $('qNotes').value.trim(),
        is_preferred: setPref,
        updated_at: new Date().toISOString()
      };
      const id = $('qId').value;
      const res = id
        ? await sb.from('mgpack_supplier_quotes').update(payload).eq('id', id).select().single()
        : await sb.from('mgpack_supplier_quotes').insert(payload).select().single();
      if (res.error) { setFormStatus('qFormStatus', false, res.error.message); return; }
      closeModal('quoteModal');
      if (setPref && res.data?.id) {
        await loadAllData();
        await setPreferredQuote(res.data.id);
      } else {
        toast('Supplier quote saved.');
        await loadAllData();
      }
    });

    $('adjustForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFormStatus('adjFormStatus');
      const pid = Number($('adjProductId').value);
      const inv = invByProductId(pid);
      const prod = productById(pid);
      const qty = num($('adjQty').value);
      if (!inv || !prod || qty === 0) { setFormStatus('adjFormStatus', false, 'Enter a non-zero quantity change.'); return; }
      const before = num(inv.on_hand_cartons);
      const after = before + qty;
      if (after < 0) { setFormStatus('adjFormStatus', false, `Cannot reduce below 0 (current stock: ${before} ctns).`); return; }
      const now = new Date().toISOString();
      const { error: uErr } = await sb.from('mgpack_inventory').update({ on_hand_cartons: after, updated_at: now }).eq('id', inv.id);
      if (uErr) { setFormStatus('adjFormStatus', false, uErr.message); return; }
      const { error: mErr } = await sb.from('mgpack_stock_movements').insert({
        product_id: pid,
        sku: prod.sku,
        movement_type: $('adjType').value,
        qty_change: qty,
        balance_before: before,
        balance_after: after,
        unit_cost_aud: num(inv.landed_cost_aud),
        reference_no: $('adjRef').value.trim(),
        batch_lot: $('adjBatch').value.trim(),
        notes: $('adjNotes').value.trim(),
        actor_email: state.actorEmail
      });
      if (mErr) { setFormStatus('adjFormStatus', false, mErr.message); return; }
      closeModal('adjustModal');
      toast(`Stock updated for ${prod.sku}: ${before} → ${after} ctns.`);
      await loadAllData();
    });

    $('poForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFormStatus('poFormStatus');
      const sup = supplierById($('poSupplierId').value);
      const lines = [];
      $('poLinesTbody').querySelectorAll('tr').forEach((tr) => {
        const pid = Number(tr.querySelector('.po-line-sku')?.value);
        const qty = num(tr.querySelector('.po-line-qty')?.value);
        const cost = num(tr.querySelector('.po-line-cost')?.value);
        const prod = productById(pid);
        if (pid && qty > 0 && prod) {
          lines.push({ product_id: pid, sku: prod.sku, product_name: prod.name, ordered_cartons: qty, unit_cost_aud: cost, line_total_aud: Number((qty * cost).toFixed(2)) });
        }
      });
      if (!lines.length) { setFormStatus('poFormStatus', false, 'Add at least one line item.'); return; }
      const totals = recalcPoModalTotals();
      const { data: poRow, error: poErr } = await sb.from('mgpack_purchase_orders').insert({
        po_number: $('poNumber').value.trim(),
        supplier_id: Number($('poSupplierId').value),
        status: $('poStatus').value,
        currency: sup?.currency || 'AUD',
        fx_rate_to_aud: sup?.currency === 'USD' ? 1.54 : 1.0,
        order_date: $('poOrderDate').value,
        expected_date: $('poExpectedDate').value || null,
        freight_aud: Number(totals.freight.toFixed(2)),
        gst_applicable: $('poGst').checked,
        subtotal_aud: Number(totals.sub.toFixed(2)),
        gst_aud: Number(totals.gst.toFixed(2)),
        total_aud: Number(totals.total.toFixed(2)),
        delivery_address: $('poDelivery').value.trim(),
        supplier_ref: $('poSupRef').value.trim(),
        notes: $('poNotes').value.trim(),
        created_by: state.actorEmail
      }).select().single();
      if (poErr) { setFormStatus('poFormStatus', false, poErr.message); return; }

      const { error: iErr } = await sb.from('mgpack_po_items').insert(lines.map((l) => ({ ...l, po_id: poRow.id })));
      if (iErr) { setFormStatus('poFormStatus', false, iErr.message); return; }

      closeModal('poModal');
      toast(`Created Purchase Order ${poRow.po_number} (${aud(totals.total)}).`);
      switchWorkspace('pos');
      await loadAllData();
    });

    $('receiveForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFormStatus('receiveFormStatus');
      const poId = Number($('recPoId').value);
      const po = state.pos.find((p) => Number(p.id) === poId);
      if (!po) return;
      const notes = $('recNotes').value.trim();
      const now = new Date().toISOString();
      const trs = Array.from($('receiveLinesTbody').querySelectorAll('tr'));
      let totalReceivedNow = 0;
      let allComplete = true;

      try {
        for (const tr of trs) {
          const itemId = Number(tr.dataset.recItem);
          const pid = Number(tr.dataset.recPid);
          const sku = tr.dataset.recSku;
          const cost = num(tr.dataset.recCost);
          const prevRec = num(tr.dataset.recPrev);
          const ord = num(tr.dataset.recOrd);
          const recNow = Math.max(0, num(tr.querySelector('.rec-qty-inp')?.value));
          const lot = (tr.querySelector('.rec-lot-inp')?.value || '').trim();
          const newRec = prevRec + recNow;
          if (newRec < ord) allComplete = false;
          if (recNow <= 0) continue;
          totalReceivedNow += recNow;

          const { error: e1 } = await sb.from('mgpack_po_items')
            .update({ received_cartons: newRec, batch_lot: lot })
            .eq('id', itemId);
          if (e1) throw e1;

          const inv = invByProductId(pid);
          if (inv) {
            const before = num(inv.on_hand_cartons);
            const after = before + recNow;
            const { error: e2 } = await sb.from('mgpack_inventory')
              .update({ on_hand_cartons: after, updated_at: now })
              .eq('id', inv.id);
            if (e2) throw e2;

            const { error: e3 } = await sb.from('mgpack_stock_movements').insert({
              product_id: pid,
              sku,
              movement_type: 'PO Receipt',
              qty_change: recNow,
              balance_before: before,
              balance_after: after,
              unit_cost_aud: cost || num(inv.landed_cost_aud),
              reference_no: po.po_number,
              batch_lot: lot,
              notes: notes || `Goods received against ${po.po_number}`,
              actor_email: state.actorEmail
            });
            if (e3) throw e3;
          }
        }

        if (totalReceivedNow === 0) {
          setFormStatus('receiveFormStatus', false, 'Enter at least 1 carton received.');
          return;
        }

        const newStatus = allComplete ? 'Received' : 'Partially Received';
        const { error: poErr } = await sb.from('mgpack_purchase_orders')
          .update({ status: newStatus, received_at: allComplete ? now : po.received_at, updated_at: now })
          .eq('id', po.id);
        if (poErr) throw poErr;

        closeModal('receiveModal');
        toast(`Received ${totalReceivedNow} carton(s) into stock (${po.po_number} → ${newStatus}).`);
        await loadAllData();
      } catch (err) {
        setFormStatus('receiveFormStatus', false, 'Goods receipt error: ' + err.message);
      }
    });
  }

  verifyAdminAndBoot();
})();

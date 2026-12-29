/* ==========================================================================
   MG. Pack Admin CMS Controller v3
   - Server-Side 3-Attempt Lockout (public.mgpack_login_attempts) + Email Reset
   - Hero Banner Multi-Upload (Images & Videos)
   - Dynamic Categories CRUD + Image Upload/Update/Delete
   - Products CRUD + Size/Capacity + Usage + Popular Line Toggle
   - Industry Pack Pages Hero Image Upload/Update/Delete
   - FAQs CRUD
   - Blogs CRUD + Static blog/<slug>.html Export
   - Google Nano Banana (Gemini AI) Image Studio
   - Live Site Settings + Quotes & Enquiries Inbox
   ========================================================================== */
(function () {
  'use strict';

  const cfg = window.MGPACK_CONFIG;
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);

  let allHeroSlides = [];
  let allCategories = [];
  let allProducts = [];
  let allIndustries = [];
  let allFaqs = [];
  let allBlogs = [];
  let allEnquiries = [];
  let lastNanoBlob = null;
  let lastNanoMime = 'image/png';
  const GEMINI_KEY_STORAGE = 'mgpack_gemini_api_key';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const resolveImg = (u) => {
    if (!u) return '../assets/images/warm-hero-maison.jpg';
    if (/^https?:\/\//i.test(u) || u.startsWith('data:')) return u;
    return '../' + u.replace(/^\/+/, '');
  };
  const slugify = (str) => String(str || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);

  function setStatus(id, type, msg) {
    const el = $(id);
    if (!el) return;
    el.className = `form-status ${type === 'ok' ? 'is-success' : 'is-error'}`;
    el.textContent = msg;
  }
  function clearStatus(id) {
    const el = $(id);
    if (el) { el.className = 'form-status'; el.textContent = ''; }
  }

  async function uploadMediaFile(file, folder) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const safeName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from(cfg.storageBucket).upload(safeName, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type || 'image/jpeg'
    });
    if (error) throw error;
    const { data } = sb.storage.from(cfg.storageBucket).getPublicUrl(safeName);
    return data.publicUrl;
  }

  // ---------- 3-ATTEMPT SERVER-SIDE LOCKOUT & EMAIL RESET ----------
  async function getLockoutState(email) {
    const clean = (email || '').trim().toLowerCase();
    if (!clean) return { failed_count: 0, isLocked: false };
    const { data } = await sb.from('mgpack_login_attempts').select('failed_count, locked_until').eq('email', clean).maybeSingle();
    if (!data) return { failed_count: 0, isLocked: false };
    const isLocked = Boolean((data.locked_until && new Date(data.locked_until) > new Date()) || data.failed_count >= 3);
    return { failed_count: data.failed_count || 0, locked_until: data.locked_until, isLocked };
  }

  async function recordFailedAttempt(email) {
    const clean = (email || '').trim().toLowerCase();
    if (!clean || !clean.includes('@')) return { failed_count: 1, isLocked: false };
    const cur = await getLockoutState(clean);
    if (cur.failed_count === 0) {
      await sb.from('mgpack_login_attempts').insert({ email: clean, failed_count: 1 });
    } else {
      await sb.from('mgpack_login_attempts').update({ failed_count: cur.failed_count + 1 }).eq('email', clean);
    }
    return await getLockoutState(clean);
  }

  async function clearLockoutAsAdmin(email) {
    const clean = (email || '').trim().toLowerCase();
    if (!clean) return;
    await sb.from('mgpack_login_attempts').upsert({ email: clean, failed_count: 0, locked_until: null });
  }

  function renderLockUi(state) {
    const banner = $('loginLockBanner');
    const hint = $('loginAttemptsHint');
    const btn = $('loginSubmitBtn');
    if (state.isLocked) {
      banner?.classList.add('is-open');
      if (btn) btn.disabled = true;
      if (hint) hint.textContent = 'Account locked (3/3 failed attempts). Reset password via email.';
    } else {
      banner?.classList.remove('is-open');
      if (btn) btn.disabled = false;
      const left = Math.max(0, 3 - (state.failed_count || 0));
      if (hint) hint.textContent = `${left} attempt${left === 1 ? '' : 's'} remaining before lockout`;
    }
  }

  $('loginEmail')?.addEventListener('blur', async () => {
    const email = $('loginEmail').value.trim();
    if (email.includes('@')) renderLockUi(await getLockoutState(email));
  });

  // Handle Password Recovery Email Redirect (#type=recovery)
  sb.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      $('adminLoginSection').style.display = 'none';
      $('adminDashboard').style.display = 'none';
      $('adminRecoverySection').style.display = 'block';
    }
  });

  $('recoveryForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearStatus('recStatus');
    const p1 = $('recNewPw').value;
    const p2 = $('recConfirmPw').value;
    if (p1 !== p2) { setStatus('recStatus', 'err', 'Passwords do not match.'); return; }
    const btn = $('recSubmitBtn');
    btn.disabled = true; btn.textContent = 'Updating password…';
    const { data, error } = await sb.auth.updateUser({ password: p1 });
    btn.disabled = false; btn.textContent = 'Save New Password & Unlock';
    if (error) { setStatus('recStatus', 'err', error.message); return; }
    if (data?.user?.email) await clearLockoutAsAdmin(data.user.email);
    setStatus('recStatus', 'ok', 'Password updated and account unlocked! Loading Admin Console…');
    setTimeout(() => {
      $('adminRecoverySection').style.display = 'none';
      checkSession();
    }, 900);
  });

  $('btnTriggerResetEmail')?.addEventListener('click', async () => {
    clearStatus('loginStatus');
    const email = ($('loginEmail').value || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setStatus('loginStatus', 'err', 'Enter your admin email address above (e.g. contact@mgpack.com.au) first.');
      return;
    }
    const btn = $('btnTriggerResetEmail');
    btn.disabled = true; btn.textContent = 'Sending reset email…';
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
    btn.disabled = false; btn.textContent = 'Reset Password via Email';
    if (error) {
      setStatus('loginStatus', 'err', `Reset email error: ${error.message}`);
    } else {
      setStatus('loginStatus', 'ok', `Password reset link triggered to ${email}. Check your inbox (and spam folder) to set a new password and unlock your account.`);
    }
  });

  async function checkSession() {
    if (window.location.hash.includes('type=recovery')) {
      $('adminLoginSection').style.display = 'none';
      $('adminDashboard').style.display = 'none';
      $('adminRecoverySection').style.display = 'block';
      return;
    }
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      window.__MGPACK_ADMIN_VERIFIED__ = false;
      const bf = $('brandingStudioFrame');
      if (bf) { bf.src = 'about:blank'; delete bf.dataset.loaded; }
      const pf = $('procurementModuleFrame');
      if (pf) { pf.src = 'about:blank'; delete pf.dataset.loaded; }
      $('adminLoginSection').style.display = 'block';
      $('adminDashboard').style.display = 'none';
      $('adminLogoutBtn').style.display = 'none';
      $('adminUserEmail').textContent = '';
      return;
    }
    const { data: adminRow, error } = await sb.from('mgpack_admins').select('email').eq('user_id', session.user.id).maybeSingle();
    if (error || !adminRow) {
      window.__MGPACK_ADMIN_VERIFIED__ = false;
      await sb.auth.signOut();
      setStatus('loginStatus', 'err', 'This account is not authorised as an MG. Pack administrator.');
      return;
    }
    window.__MGPACK_ADMIN_VERIFIED__ = true;
    await clearLockoutAsAdmin(session.user.email);
    $('adminLoginSection').style.display = 'none';
    $('adminRecoverySection').style.display = 'none';
    $('adminDashboard').style.display = 'block';
    $('adminLogoutBtn').style.display = 'inline-flex';
    $('adminUserEmail').textContent = session.user.email;
    ensureBrandingStudioLoaded();
    ensureProcurementModuleLoaded();
    await loadAllData();
  }

  $('adminLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearStatus('loginStatus');
    const email = $('loginEmail').value.trim().toLowerCase();
    const password = $('loginPassword').value;

    const lockState = await getLockoutState(email);
    renderLockUi(lockState);
    if (lockState.isLocked) {
      setStatus('loginStatus', 'err', 'Account locked after 3 failed attempts. Click "Reset Password via Email" to unlock.');
      return;
    }

    const btn = $('loginSubmitBtn');
    btn.disabled = true; btn.textContent = 'Signing in…';
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    btn.disabled = false; btn.textContent = 'Sign In';

    if (error || !data?.session) {
      const updated = await recordFailedAttempt(email);
      renderLockUi(updated);
      if (updated.isLocked) {
        setStatus('loginStatus', 'err', '3 failed attempts reached — Admin login is now locked. Click "Reset Password via Email" to reset and unlock.');
      } else {
        setStatus('loginStatus', 'err', `Invalid email or password. ${Math.max(0, 3 - updated.failed_count)} attempt(s) remaining before lockout.`);
      }
      return;
    }
    await clearLockoutAsAdmin(email);
    await checkSession();
  });

  $('adminLogoutBtn')?.addEventListener('click', async () => {
    window.__MGPACK_ADMIN_VERIFIED__ = false;
    const bf = $('brandingStudioFrame');
    if (bf) { bf.src = 'about:blank'; delete bf.dataset.loaded; }
    const lb = $('brandingLoadingBanner');
    if (lb) lb.style.display = 'flex';
    const pf = $('procurementModuleFrame');
    if (pf) { pf.src = 'about:blank'; delete pf.dataset.loaded; }
    const plb = $('procurementLoadingBanner');
    if (plb) plb.style.display = 'flex';
    await sb.auth.signOut();
    await checkSession();
  });

  // ---------- TABS & MODALS ----------
  function ensureBrandingStudioLoaded(forceReload) {
    const bf = $('brandingStudioFrame');
    const lb = $('brandingLoadingBanner');
    if (!bf || !window.__MGPACK_ADMIN_VERIFIED__) return;
    if (forceReload || !bf.dataset.loaded || bf.getAttribute('src') === 'about:blank') {
      if (lb) lb.style.display = 'flex';
      bf.onload = () => {
        if (bf.getAttribute('src') !== 'about:blank' && lb) lb.style.display = 'none';
      };
      bf.src = 'branding-studio.html?v=20261224c' + (forceReload ? '&t=' + Date.now() : '');
      bf.dataset.loaded = '1';
    }
  }
  function ensureProcurementModuleLoaded(forceReload) {
    const pf = $('procurementModuleFrame');
    const lb = $('procurementLoadingBanner');
    if (!pf || !window.__MGPACK_ADMIN_VERIFIED__) return;
    if (forceReload || !pf.dataset.loaded || pf.getAttribute('src') === 'about:blank') {
      if (lb) lb.style.display = 'flex';
      pf.onload = () => {
        if (pf.getAttribute('src') !== 'about:blank' && lb) lb.style.display = 'none';
      };
      pf.src = 'procurement-module.html?v=20261224d' + (forceReload ? '&t=' + Date.now() : '');
      pf.dataset.loaded = '1';
    }
  }
  function switchTab(tabName) {
    document.querySelectorAll('.admin-tab').forEach((t) => t.classList.toggle('is-active', t.dataset.tab === tabName));
    document.querySelectorAll('.admin-panel').forEach((p) => p.classList.toggle('is-active', p.id === `panel-${tabName}`));
    if (tabName === 'branding') {
      ensureBrandingStudioLoaded(false);
      setTimeout(() => { try { $('brandingStudioFrame')?.contentWindow?.postMessage({ type: 'mgpack:reflow' }, '*'); } catch (_) {} }, 120);
    }
    if (tabName === 'procurement') {
      ensureProcurementModuleLoaded(false);
    }
  }
  $('btnReloadProcurement')?.addEventListener('click', () => ensureProcurementModuleLoaded(true));
  $('btnExpandProcurement')?.addEventListener('click', () => {
    const pf = $('procurementModuleFrame');
    const btn = $('btnExpandProcurement');
    if (!pf || !btn) return;
    const expanded = pf.dataset.expanded === '1';
    pf.style.height = expanded ? 'calc(100vh - 180px)' : '1500px';
    pf.dataset.expanded = expanded ? '0' : '1';
    btn.textContent = expanded ? '⤢ Expand Height' : '⤡ Standard Height';
  });
  $('btnReloadBranding')?.addEventListener('click', () => ensureBrandingStudioLoaded(true));
  $('btnExpandBranding')?.addEventListener('click', () => {
    const bf = $('brandingStudioFrame');
    const btn = $('btnExpandBranding');
    if (!bf || !btn) return;
    const expanded = bf.dataset.expanded === '1';
    bf.style.height = expanded ? 'calc(100vh - 180px)' : '1400px';
    bf.dataset.expanded = expanded ? '0' : '1';
    btn.textContent = expanded ? '⤢ Expand Height' : '⤡ Standard Height';
  });
  document.querySelectorAll('.admin-tab').forEach((tab) => tab.addEventListener('click', () => switchTab(tab.dataset.tab)));
  $('btnOpenNanoBanana')?.addEventListener('click', () => switchTab('ai'));
  $('btnHeroToAi')?.addEventListener('click', () => switchTab('ai'));
  document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => $(b.dataset.closeModal).classList.remove('is-open')));

  async function loadAllData() {
    await Promise.all([loadHeroSlides(), loadCategories(), loadProducts(), loadIndustries(), loadFaqs(), loadBlogs(), loadSettings(), loadEnquiries()]);
  }

  // ---------- 1. HERO BANNER SLIDES ----------
  async function loadHeroSlides() {
    const { data } = await sb.from('mgpack_hero_media').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true });
    allHeroSlides = data || [];
    $('countHero').textContent = String(allHeroSlides.length);
    $('adminHeroTbody').innerHTML = allHeroSlides.map((s) => {
      const src = resolveImg(s.media_url);
      const isVid = s.media_type === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(src);
      return `<tr>
        <td>${isVid ? `<video class="admin-thumb" src="${esc(src)}" muted playsinline></video>` : `<img class="admin-thumb" src="${esc(src)}" alt=""/>`}</td>
        <td><span class="sku-badge">${isVid ? 'VIDEO' : 'IMAGE'}</span></td>
        <td><strong>${esc(s.caption_top)} ${esc(s.caption_bold)}</strong><div style="font-size:12px; color:var(--quiet);">Link: ${esc(s.link_url)}</div></td>
        <td>${s.sort_order}</td>
        <td>${s.is_active ? '<span class="pill-ok">Live</span>' : '<span class="pill-muted">Hidden</span>'}</td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-sm" data-edit-hero="${s.id}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-hero="${s.id}">Delete</button>
        </td>
      </tr>`;
    }).join('') || '<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--quiet);">No hero slides yet.</td></tr>';
  }

  function updateHeroModalPreview(url, type) {
    const wrap = $('heroMediaPreviewWrap');
    const src = resolveImg(url);
    wrap.innerHTML = (type === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(src))
      ? `<video src="${esc(src)}" muted autoplay loop playsinline style="width:100%; height:100%; object-fit:cover;"></video>`
      : `<img src="${esc(src)}" alt="" style="width:100%; height:100%; object-fit:cover;"/>`;
  }

  function openHeroModal(slide) {
    clearStatus('heroFormStatus');
    $('heroSingleFile').value = '';
    if (slide) {
      $('heroModalTitle').textContent = `Edit Hero Slide #${slide.id}`;
      $('heroId').value = slide.id;
      $('heroType').value = slide.media_type || 'image';
      $('heroSort').value = slide.sort_order ?? 50;
      $('heroMediaUrl').value = slide.media_url || '';
      $('heroCapTop').value = slide.caption_top || '';
      $('heroCapBold').value = slide.caption_bold || '';
      $('heroAlt').value = slide.alt_text || '';
      $('heroLink').value = slide.link_url || 'products/index.html';
      $('heroActive').checked = Boolean(slide.is_active);
      updateHeroModalPreview(slide.media_url, slide.media_type);
    } else {
      $('heroModalTitle').textContent = 'Add Hero Slide';
      $('heroForm').reset();
      $('heroId').value = '';
      $('heroSort').value = (allHeroSlides.length + 1) * 10;
      $('heroCapTop').value = 'Behind every great meal,';
      $('heroCapBold').value = 'the right essentials.';
      $('heroLink').value = 'products/index.html';
      $('heroActive').checked = true;
      updateHeroModalPreview('assets/images/hero-emerald-packaging.jpg', 'image');
    }
    $('heroModal').classList.add('is-open');
  }
  $('btnNewHero')?.addEventListener('click', () => openHeroModal(null));

  $('heroMultiFile')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setStatus('heroMultiStatus', 'ok', `Uploading ${files.length} file(s)…`);
    let uploaded = 0;
    let baseOrder = allHeroSlides.reduce((m, s) => Math.max(m, s.sort_order || 0), 0);
    try {
      for (const file of files) {
        const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
        const publicUrl = await uploadMediaFile(file, 'hero');
        baseOrder += 10;
        const { error } = await sb.from('mgpack_hero_media').insert({
          media_type: isVideo ? 'video' : 'image',
          media_url: publicUrl,
          caption_top: 'Behind every great meal,',
          caption_bold: 'the right essentials.',
          alt_text: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
          link_url: 'products/index.html',
          sort_order: baseOrder,
          is_active: true
        });
        if (error) throw error;
        uploaded++;
      }
      setStatus('heroMultiStatus', 'ok', `Uploaded ${uploaded} slide(s) live to Homepage Hero!`);
      await loadHeroSlides();
    } catch (err) {
      setStatus('heroMultiStatus', 'err', err.message);
    } finally { e.target.value = ''; }
  });

  $('heroSingleFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    $('saveHeroBtn').disabled = true;
    try {
      const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
      const url = await uploadMediaFile(file, 'hero');
      $('heroType').value = isVideo ? 'video' : 'image';
      $('heroMediaUrl').value = url;
      updateHeroModalPreview(url, isVideo ? 'video' : 'image');
      setStatus('heroFormStatus', 'ok', 'Uploaded to Supabase Storage.');
    } catch (err) { setStatus('heroFormStatus', 'err', err.message); }
    finally { $('saveHeroBtn').disabled = false; }
  });
  $('heroMediaUrl')?.addEventListener('input', (e) => updateHeroModalPreview(e.target.value, $('heroType').value));

  $('heroForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      media_type: $('heroType').value,
      media_url: $('heroMediaUrl').value.trim(),
      caption_top: $('heroCapTop').value.trim(),
      caption_bold: $('heroCapBold').value.trim(),
      alt_text: $('heroAlt').value.trim() || 'MG. Pack restaurant packaging',
      link_url: $('heroLink').value.trim() || 'products/index.html',
      sort_order: parseInt($('heroSort').value, 10) || 50,
      is_active: $('heroActive').checked
    };
    const id = $('heroId').value;
    const res = id ? await sb.from('mgpack_hero_media').update(payload).eq('id', Number(id)) : await sb.from('mgpack_hero_media').insert(payload);
    if (res.error) { setStatus('heroFormStatus', 'err', res.error.message); return; }
    $('heroModal').classList.remove('is-open');
    await loadHeroSlides();
  });

  // ---------- 2. DYNAMIC CATEGORIES CRUD (UPLOAD, UPDATE, DELETE IMAGE) ----------
  function populateCategoryDropdowns() {
    const prodSel = $('prodCat');
    const filterSel = $('adminProdCatFilter');
    if (prodSel) {
      const cur = prodSel.value;
      prodSel.innerHTML = allCategories.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`).join('');
      if (cur && allCategories.some((c) => c.slug === cur)) prodSel.value = cur;
    }
    if (filterSel) {
      const curF = filterSel.value || 'all';
      filterSel.innerHTML = '<option value="all">All Categories</option>' + allCategories.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`).join('');
      filterSel.value = curF;
    }
  }

  async function loadCategories() {
    const { data } = await sb.from('mgpack_categories').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true });
    allCategories = data || [];
    $('countCategories').textContent = String(allCategories.length);
    populateCategoryDropdowns();
    $('adminCategoriesTbody').innerHTML = allCategories.map((c) => `
      <tr>
        <td>${c.image_url ? `<img class="admin-thumb" src="${resolveImg(c.image_url)}" alt=""/>` : '<span class="pill-muted">No image</span>'}</td>
        <td><strong>${esc(c.name)}</strong><div style="font-size:12px; color:var(--quiet);">Slug: <code>${esc(c.slug)}</code> · ${esc(c.short_desc).slice(0, 75)}</div></td>
        <td><span class="sku-badge">${esc(c.tag || 'Range')}</span></td>
        <td>${c.sort_order}</td>
        <td>${c.is_active ? '<span class="pill-ok">Live</span>' : '<span class="pill-muted">Hidden</span>'}</td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-sm" data-edit-cat="${c.id}">Edit / Image</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-cat="${c.id}" data-del-name="${esc(c.name)}">Delete</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--quiet);">No categories yet.</td></tr>';
  }

  function openCategoryModal(cat) {
    clearStatus('categoryFormStatus');
    $('catImgFile').value = '';
    if (cat) {
      $('categoryModalTitle').textContent = `Edit Category — ${cat.name}`;
      $('catId').value = cat.id;
      $('catName').value = cat.name;
      $('catSlug').value = cat.slug;
      $('catTag').value = cat.tag || '';
      $('catSort').value = cat.sort_order ?? 50;
      $('catImgUrl').value = cat.image_url || '';
      $('catImgPreview').src = resolveImg(cat.image_url);
      $('catShortDesc').value = cat.short_desc || '';
      $('catHeroSub').value = cat.hero_subtitle || '';
      $('catActive').checked = Boolean(cat.is_active);
    } else {
      $('categoryModalTitle').textContent = 'Add New Product Category';
      $('categoryForm').reset();
      $('catId').value = '';
      $('catSort').value = (allCategories.length + 1) * 10;
      $('catTag').value = 'Commercial Range';
      $('catActive').checked = true;
      $('catImgPreview').src = '../assets/images/hero-emerald-packaging.jpg';
    }
    $('categoryModal').classList.add('is-open');
  }
  $('btnNewCategory')?.addEventListener('click', () => { switchTab('categories'); openCategoryModal(null); });
  $('btnNewCategory2')?.addEventListener('click', () => openCategoryModal(null));
  $('catName')?.addEventListener('input', () => { if (!$('catId').value) $('catSlug').value = slugify($('catName').value); });

  $('catImgFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    $('saveCategoryBtn').disabled = true;
    try {
      const url = await uploadMediaFile(file, 'categories');
      $('catImgUrl').value = url;
      $('catImgPreview').src = url;
      setStatus('categoryFormStatus', 'ok', 'Category image uploaded to Supabase Storage.');
    } catch (err) { setStatus('categoryFormStatus', 'err', err.message); }
    finally { $('saveCategoryBtn').disabled = false; }
  });
  $('btnClearCatImg')?.addEventListener('click', () => {
    $('catImgUrl').value = '';
    $('catImgPreview').src = '../assets/images/hero-emerald-packaging.jpg';
    setStatus('categoryFormStatus', 'ok', 'Category image cleared — click Save Category to apply.');
  });

  $('categoryForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: $('catName').value.trim(),
      slug: slugify($('catSlug').value || $('catName').value),
      tag: $('catTag').value.trim() || 'Commercial Range',
      sort_order: parseInt($('catSort').value, 10) || 50,
      image_url: $('catImgUrl').value.trim(),
      short_desc: $('catShortDesc').value.trim(),
      hero_subtitle: $('catHeroSub').value.trim() || $('catShortDesc').value.trim(),
      is_active: $('catActive').checked
    };
    const id = $('catId').value;
    const res = id ? await sb.from('mgpack_categories').update(payload).eq('id', Number(id)) : await sb.from('mgpack_categories').insert(payload);
    if (res.error) { setStatus('categoryFormStatus', 'err', res.error.message); return; }
    $('categoryModal').classList.remove('is-open');
    await loadCategories();
  });

  // ---------- 3. PRODUCTS CRUD (SIZE/CAPACITY, USAGE, POPULAR LINE) ----------
  async function loadProducts() {
    const { data } = await sb.from('mgpack_products').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true });
    allProducts = data || [];
    $('countProducts').textContent = String(allProducts.length);
    renderProductsTable();
  }

  function renderProductsTable() {
    const q = ($('adminProductSearch').value || '').trim().toLowerCase();
    const catF = $('adminProdCatFilter')?.value || 'all';
    const popOnly = $('adminPopularOnly')?.checked || false;
    const rows = allProducts.filter((p) => {
      const qOk = !q || `${p.sku} ${p.name} ${p.size_capacity || ''} ${p.recommended_usage || ''} ${p.category_name}`.toLowerCase().includes(q);
      const cOk = catF === 'all' || p.category_slug === catF;
      const pOk = !popOnly || Boolean(p.is_popular);
      return qOk && cOk && pOk;
    });
    $('adminProductsTbody').innerHTML = rows.map((p) => `
      <tr>
        <td><img class="admin-thumb" src="${resolveImg(p.image_url)}" alt=""/></td>
        <td><span class="sku-badge">${esc(p.sku)}</span></td>
        <td>
          <strong>${esc(p.name)}</strong>
          <div style="font-size:12px; color:var(--emerald); font-weight:600;">${esc(p.size_capacity || p.dimensions || '')}</div>
          <div style="font-size:12px; color:var(--quiet);">Usage: ${esc(p.recommended_usage || p.summary || '')}</div>
        </td>
        <td>${esc(p.category_name)}</td>
        <td>
          <button type="button" class="btn btn-sm ${p.is_popular ? 'btn-gold' : 'btn-outline'}" data-toggle-popular="${p.id}" data-pop-val="${p.is_popular ? '1' : '0'}">${p.is_popular ? '★ Popular Line' : '+ Add Popular'}</button>
        </td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-sm" data-edit-prod="${p.id}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-prod="${p.id}" data-del-sku="${esc(p.sku)}">Delete</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--quiet);">No matching products.</td></tr>';
  }
  $('adminProductSearch')?.addEventListener('input', renderProductsTable);
  $('adminProdCatFilter')?.addEventListener('change', renderProductsTable);
  $('adminPopularOnly')?.addEventListener('change', renderProductsTable);

  function openProductModal(prod) {
    clearStatus('productFormStatus');
    populateCategoryDropdowns();
    $('prodImgFile').value = '';
    if (prod) {
      $('productModalTitle').textContent = `Edit Product — ${prod.sku}`;
      $('prodId').value = prod.id;
      $('prodSku').value = prod.sku;
      $('prodCat').value = prod.category_slug;
      $('prodName').value = prod.name;
      $('prodCapacity').value = prod.size_capacity || prod.dimensions || '';
      $('prodUsage').value = prod.recommended_usage || prod.summary || '';
      $('prodSubGroup').value = prod.sub_group || '';
      $('prodDims').value = prod.dimensions || '';
      $('prodMaterial').value = prod.material || '';
      $('prodSort').value = prod.sort_order ?? 100;
      $('prodUoms').value = (prod.uoms || []).join(', ');
      $('prodBadges').value = (prod.badges || []).join(', ');
      $('prodImgUrl').value = prod.image_url || '';
      $('prodImgPreview').src = resolveImg(prod.image_url);
      $('prodSummary').value = prod.summary || '';
      $('prodDesc').value = prod.description || '';
      $('prodActive').checked = Boolean(prod.is_active);
      $('prodPopular').checked = Boolean(prod.is_popular);
    } else {
      $('productModalTitle').textContent = 'Add New Product';
      $('productForm').reset();
      $('prodId').value = '';
      $('prodActive').checked = true;
      $('prodSort').value = 210;
      $('prodImgPreview').src = '../assets/images/plastic-containers.jpg';
    }
    $('productModal').classList.add('is-open');
  }
  $('btnNewProduct')?.addEventListener('click', () => { switchTab('products'); openProductModal(null); });
  $('btnNewProduct2')?.addEventListener('click', () => openProductModal(null));

  $('prodImgFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    $('saveProductBtn').disabled = true;
    try {
      const url = await uploadMediaFile(file, 'products');
      $('prodImgUrl').value = url;
      $('prodImgPreview').src = url;
      setStatus('productFormStatus', 'ok', 'Product image uploaded.');
    } catch (err) { setStatus('productFormStatus', 'err', err.message); }
    finally { $('saveProductBtn').disabled = false; }
  });
  $('prodImgUrl')?.addEventListener('input', (e) => { if (e.target.value) $('prodImgPreview').src = resolveImg(e.target.value); });

  $('productForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const catSlug = $('prodCat').value;
    const catObj = allCategories.find((c) => c.slug === catSlug);
    const payload = {
      sku: $('prodSku').value.trim().toUpperCase(),
      name: $('prodName').value.trim(),
      category_slug: catSlug,
      category_name: catObj ? catObj.name : catSlug,
      size_capacity: $('prodCapacity').value.trim(),
      recommended_usage: $('prodUsage').value.trim(),
      sub_group: $('prodSubGroup').value.trim(),
      dimensions: $('prodDims').value.trim() || $('prodCapacity').value.trim(),
      material: $('prodMaterial').value.trim(),
      sort_order: parseInt($('prodSort').value, 10) || 100,
      uoms: $('prodUoms').value.split(',').map((x) => x.trim()).filter(Boolean),
      badges: $('prodBadges').value.split(',').map((x) => x.trim()).filter(Boolean),
      image_url: $('prodImgUrl').value.trim() || (catObj?.image_url || 'assets/images/hero-emerald-packaging.jpg'),
      summary: $('prodSummary').value.trim(),
      description: $('prodDesc').value.trim(),
      is_active: $('prodActive').checked,
      is_popular: $('prodPopular').checked,
      is_featured: $('prodPopular').checked
    };
    if (!payload.uoms.length) payload.uoms = ['Carton'];
    const id = $('prodId').value;
    const res = id ? await sb.from('mgpack_products').update(payload).eq('id', Number(id)) : await sb.from('mgpack_products').insert(payload);
    if (res.error) { setStatus('productFormStatus', 'err', res.error.message); return; }
    $('productModal').classList.remove('is-open');
    await loadProducts();
  });

  // ---------- 4. INDUSTRY PAGES & HERO IMAGE UPLOAD ----------
  async function loadIndustries() {
    const { data } = await sb.from('mgpack_industry_pages').select('*').order('slug');
    allIndustries = data || [];
    const wrap = $('adminIndustriesWrap');
    if (!wrap) return;
    wrap.innerHTML = allIndustries.map((ind) => `
      <div class="form-card" data-ind-card="${esc(ind.slug)}">
        <span class="kicker">industries/${esc(ind.slug)}.html</span>
        <h3 style="font-size:18px; margin-bottom:10px;">${esc(ind.title)}</h3>
        <div class="upload-box" style="margin-bottom:12px;">
          <img class="upload-preview" id="indPrev-${esc(ind.slug)}" src="${resolveImg(ind.hero_image_url)}" alt="" style="width:120px; height:76px;"/>
          <div style="flex:1; min-width:180px;">
            <input type="file" data-ind-file="${esc(ind.slug)}" accept="image/jpeg,image/png,image/webp" style="font-size:12.5px; margin-bottom:6px;"/>
            <button type="button" class="btn btn-danger btn-sm" data-ind-clear="${esc(ind.slug)}">Remove Image</button>
          </div>
        </div>
        <div class="field"><label>Hero Image URL</label><input type="text" id="indImg-${esc(ind.slug)}" value="${esc(ind.hero_image_url)}"/></div>
        <div class="field"><label>Page Heading</label><input type="text" id="indTitle-${esc(ind.slug)}" value="${esc(ind.title)}"/></div>
        <div class="field"><label>Subtitle</label><textarea rows="2" id="indSub-${esc(ind.slug)}">${esc(ind.subtitle)}</textarea></div>
        <div class="field"><label>Default Pre-Selected Pack SKUs (comma-separated)</label><input type="text" id="indSkus-${esc(ind.slug)}" value="${esc((ind.default_skus || []).join(', '))}"/></div>
        <div style="display:flex; gap:8px; align-items:center;">
          <button type="button" class="btn btn-primary btn-sm" data-ind-save="${esc(ind.slug)}">Save Industry Page</button>
          <a class="btn btn-outline btn-sm" href="../industries/${esc(ind.slug)}.html" target="_blank">Preview Page ↗</a>
        </div>
        <div class="form-status" id="indStatus-${esc(ind.slug)}"></div>
      </div>`).join('');
  }

  document.addEventListener('change', async (e) => {
    const indFile = e.target.closest('[data-ind-file]');
    if (indFile && indFile.files?.[0]) {
      const slug = indFile.dataset.indFile;
      try {
        const url = await uploadMediaFile(indFile.files[0], 'industries');
        $(`indImg-${slug}`).value = url;
        $(`indPrev-${slug}`).src = url;
        setStatus(`indStatus-${slug}`, 'ok', 'Image uploaded — click Save Industry Page to publish.');
      } catch (err) { setStatus(`indStatus-${slug}`, 'err', err.message); }
    }
  });

  // ---------- 5. FAQs CRUD ----------
  async function loadFaqs() {
    const { data } = await sb.from('mgpack_faqs').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true });
    allFaqs = data || [];
    $('countFaqs').textContent = String(allFaqs.length);
    $('adminFaqsTbody').innerHTML = allFaqs.map((f) => `
      <tr>
        <td><span class="sku-badge">${esc(f.section)}</span></td>
        <td><strong>${esc(f.question)}</strong><div style="font-size:12px; color:var(--quiet); margin-top:3px;">${esc(f.answer).slice(0, 140)}…</div></td>
        <td>${f.show_on_home ? '<span class="pill-gold">Homepage</span>' : '<span class="pill-muted">FAQ Page</span>'}</td>
        <td>${f.sort_order}</td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-sm" data-edit-faq="${f.id}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-faq="${f.id}">Delete</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--quiet);">No FAQs yet.</td></tr>';
  }

  function openFaqModal(faq) {
    clearStatus('faqFormStatus');
    if (faq) {
      $('faqModalTitle').textContent = 'Edit FAQ';
      $('faqId').value = faq.id;
      $('faqSection').value = faq.section || 'Ordering & Pricing';
      $('faqSort').value = faq.sort_order ?? 50;
      $('faqQuestion').value = faq.question;
      $('faqAnswer').value = faq.answer;
      $('faqShowHome').checked = Boolean(faq.show_on_home);
      $('faqActive').checked = Boolean(faq.is_active);
    } else {
      $('faqModalTitle').textContent = 'Add New FAQ';
      $('faqForm').reset();
      $('faqId').value = '';
      $('faqSection').value = 'Ordering & Pricing';
      $('faqSort').value = (allFaqs.length + 1) * 10;
      $('faqActive').checked = true;
    }
    $('faqModal').classList.add('is-open');
  }
  $('btnNewFaq')?.addEventListener('click', () => openFaqModal(null));

  $('faqForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      section: $('faqSection').value.trim() || 'Ordering & Pricing',
      sort_order: parseInt($('faqSort').value, 10) || 50,
      question: $('faqQuestion').value.trim(),
      answer: $('faqAnswer').value.trim(),
      show_on_home: $('faqShowHome').checked,
      is_active: $('faqActive').checked
    };
    const id = $('faqId').value;
    const res = id ? await sb.from('mgpack_faqs').update(payload).eq('id', Number(id)) : await sb.from('mgpack_faqs').insert(payload);
    if (res.error) { setStatus('faqFormStatus', 'err', res.error.message); return; }
    $('faqModal').classList.remove('is-open');
    await loadFaqs();
  });

  // ---------- 6. BLOGS CRUD + STATIC HTML EXPORT ----------
  function buildStaticBlogHtml(b) {
    const title = b.meta_title || `${b.title} | MG. Pack`;
    const desc = b.meta_description || b.excerpt || '';
    const canon = `https://mgpack.com.au/blog/${b.slug}.html`;
    return `<!DOCTYPE html><html lang="en-AU" data-root="../"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"/><link rel="canonical" href="${canon}"/><link rel="icon" type="image/svg+xml" href="../assets/brand/favicon.svg"/><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=DM+Sans:opsz,wght@9..40,400..700&display=swap"/><link rel="stylesheet" href="../assets/css/styles.css"/></head><body><main class="container" style="max-width:860px; padding:48px 24px;" id="blogPostRoot" data-static-slug="${esc(b.slug)}"><a href="index.html" style="color:var(--emerald); font-weight:700;">← Back to MG. Pack Blogs</a><h1 style="margin:18px 0 12px;">${esc(b.title)}</h1><p style="color:var(--quiet); margin-bottom:24px;">${esc(b.excerpt)}</p><div class="article-prose">${b.content_html}</div></main><script src="../assets/js/catalog.js" defer></script><script src="../assets/js/site.js" defer></script></body></html>`;
  }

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

  async function loadBlogs() {
    const { data } = await sb.from('mgpack_blogs').select('*').order('published_at', { ascending: false });
    allBlogs = data || [];
    $('countBlogs').textContent = String(allBlogs.length);
    $('adminBlogsTbody').innerHTML = allBlogs.map((b) => {
      const viewHref = STATIC_BLOG_SLUGS.has(b.slug) ? `../blog/${encodeURIComponent(b.slug)}.html` : `../blog/post.html?slug=${encodeURIComponent(b.slug)}`;
      return `
      <tr>
        <td><img class="admin-thumb" src="${resolveImg(b.cover_image_url)}" alt=""/></td>
        <td><strong>${esc(b.title)}</strong><div style="font-size:12px; color:var(--quiet);">/blog/${esc(b.slug)}.html</div></td>
        <td>${esc(b.category)}</td>
        <td>${b.is_published ? '<span class="pill-ok">Published</span>' : '<span class="pill-muted">Draft</span>'}</td>
        <td style="white-space:nowrap;">
          <a class="btn btn-outline btn-sm" href="${viewHref}" target="_blank">View ↗</a>
          <button type="button" class="btn btn-outline btn-sm" data-export-blog="${b.id}">Export HTML</button>
          <button type="button" class="btn btn-outline btn-sm" data-edit-blog="${b.id}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-blog="${b.id}" data-del-title="${esc(b.title)}">Delete</button>
        </td>
      </tr>`;
    }).join('') || '<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--quiet);">No blog posts yet.</td></tr>';
  }

  function openBlogModal(post) {
    clearStatus('blogFormStatus');
    $('blogImgFile').value = '';
    if (post) {
      $('blogModalTitle').textContent = 'Edit Blog Article';
      $('blogId').value = post.id;
      $('blogTitle').value = post.title;
      $('blogSlug').value = post.slug;
      $('blogCat').value = post.category || 'Packaging Guides';
      $('blogAuthor').value = post.author_name || 'MG. Pack Team';
      $('blogReadMin').value = post.reading_minutes || 4;
      $('blogImgUrl').value = post.cover_image_url || '';
      $('blogImgPreview').src = resolveImg(post.cover_image_url);
      $('blogExcerpt').value = post.excerpt || '';
      $('blogContent').value = post.content_html || '';
      $('blogMetaTitle').value = post.meta_title || '';
      $('blogMetaDesc').value = post.meta_description || '';
      $('blogPublished').checked = Boolean(post.is_published);
    } else {
      $('blogModalTitle').textContent = 'Write New Blog Article';
      $('blogForm').reset();
      $('blogId').value = '';
      $('blogCat').value = 'Packaging Guides';
      $('blogAuthor').value = 'MG. Pack Team';
      $('blogReadMin').value = 4;
      $('blogPublished').checked = true;
      $('blogImgPreview').src = '../assets/images/warm-hero-maison.jpg';
    }
    $('blogModal').classList.add('is-open');
  }
  $('btnNewBlog')?.addEventListener('click', () => { switchTab('blogs'); openBlogModal(null); });
  $('btnNewBlog2')?.addEventListener('click', () => openBlogModal(null));
  $('blogTitle')?.addEventListener('input', () => { if (!$('blogId').value) $('blogSlug').value = slugify($('blogTitle').value); });

  document.querySelectorAll('[data-insert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ta = $('blogContent');
      const snippet = btn.getAttribute('data-insert').replace(/\\n/g, '\n');
      const start = ta.selectionStart || ta.value.length;
      ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(ta.selectionEnd || start);
      ta.focus();
    });
  });

  $('blogImgFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    $('saveBlogBtn').disabled = true;
    try {
      const url = await uploadMediaFile(file, 'blogs');
      $('blogImgUrl').value = url;
      $('blogImgPreview').src = url;
      setStatus('blogFormStatus', 'ok', 'Cover image uploaded.');
    } catch (err) { setStatus('blogFormStatus', 'err', err.message); }
    finally { $('saveBlogBtn').disabled = false; }
  });

  $('blogForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = $('blogTitle').value.trim();
    const payload = {
      title,
      slug: slugify($('blogSlug').value || title),
      category: $('blogCat').value.trim() || 'Packaging Guides',
      author_name: $('blogAuthor').value.trim() || 'MG. Pack Team',
      reading_minutes: parseInt($('blogReadMin').value, 10) || 4,
      cover_image_url: $('blogImgUrl').value.trim() || 'assets/images/hero-emerald-packaging.jpg',
      excerpt: $('blogExcerpt').value.trim(),
      content_html: $('blogContent').value.trim(),
      meta_title: $('blogMetaTitle').value.trim() || `${title} | MG. Pack`,
      meta_description: $('blogMetaDesc').value.trim() || $('blogExcerpt').value.trim(),
      is_published: $('blogPublished').checked
    };
    const id = $('blogId').value;
    const res = id ? await sb.from('mgpack_blogs').update(payload).eq('id', Number(id)) : await sb.from('mgpack_blogs').insert(payload);
    if (res.error) { setStatus('blogFormStatus', 'err', res.error.message); return; }
    $('blogModal').classList.remove('is-open');
    await loadBlogs();
  });

  // ---------- 7. NANO BANANA AI STUDIO ----------
  const AI_PRESETS = {
    hero: 'Widescreen editorial commercial photography of stacked matte-black rectangular takeaway containers with clear snap lids, silver aluminum catering foil trays, heavy-duty foil roll, commercial cling wrap, and blue nitrile gloves on a pale limestone counter with subtle deep emerald tiled backdrop and natural daylight, zero text, zero logos.',
    containers: 'Studio commercial catalog photograph of stacked matte-black 750ml rectangular polypropylene takeaway containers with clear snap lids and round deli tubs on a warm alabaster stone countertop, bright studio daylight, zero text, zero logos.',
    foil: 'Studio commercial catalog photograph of heavy-gauge silver aluminum catering foil trays and wide commercial aluminum foil roll on a warm limestone surface with clean shadows, zero text, zero logos.',
    gloves: 'Studio commercial catalog photograph of powder-free blue nitrile disposable hospitality gloves laid beside an unbranded matte white dispenser box on warm alabaster stone, soft studio daylight, zero text, zero logos.',
    cling: 'Studio commercial catalog photograph of a wide commercial catering clear cling wrap film roll beside a clean unbranded kraft corrugated cutter box on warm alabaster stone, zero text, zero logos.'
  };
  try { const sk = localStorage.getItem(GEMINI_KEY_STORAGE); if (sk && $('geminiApiKey')) $('geminiApiKey').value = sk; } catch (_) {}
  $('btnSaveGeminiKey')?.addEventListener('click', () => {
    const k = ($('geminiApiKey').value || '').trim();
    if (!k) { setStatus('nanoStatus', 'err', 'Enter your Google Gemini API key first.'); return; }
    try { localStorage.setItem(GEMINI_KEY_STORAGE, k); } catch (_) {}
    setStatus('nanoStatus', 'ok', 'Gemini API key saved privately in this browser.');
  });
  document.querySelectorAll('[data-ai-preset]').forEach((b) => b.addEventListener('click', () => { if (AI_PRESETS[b.dataset.aiPreset]) $('nanoPrompt').value = AI_PRESETS[b.dataset.aiPreset]; }));

  function base64ToBlob(b64, mime) {
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  $('nanoBananaForm')?.addEventListener('submit', async (e) => {
    e.preventDefault(); clearStatus('nanoStatus');
    const apiKey = ($('geminiApiKey').value || '').trim();
    const model = $('nanoModel').value;
    const aspectRatio = $('nanoAspect').value;
    const prompt = ($('nanoPrompt').value || '').trim();
    if (!apiKey) { setStatus('nanoStatus', 'err', 'Paste your Google Gemini API key from aistudio.google.com/apikey.'); return; }
    try { localStorage.setItem(GEMINI_KEY_STORAGE, apiKey); } catch (_) {}
    const btn = $('btnGenerateNano'); btn.disabled = true; btn.textContent = 'Generating…';
    $('nanoPreviewBox').innerHTML = `<div style="padding:32px;">Generating with <strong>${esc(model)}</strong>…</div>`;
    $('nanoActions').style.display = 'none';
    try {
      const isImagen = /^imagen-/i.test(model);
      const endpoint = isImagen
        ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predict?key=${encodeURIComponent(apiKey)}`
        : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const bodyPayload = isImagen
        ? { instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: aspectRatio === '21:9' ? '16:9' : aspectRatio } }
        : { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio } } };
      const res = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload)
      });
      const json = await res.json();
      if (!res.ok) {
        const rawMsg = json?.error?.message || `HTTP ${res.status}`;
        if ((/free_tier/i.test(rawMsg) && /limit:\s*0/i.test(rawMsg)) || (res.status === 429 && /limit:\s*0/i.test(rawMsg))) {
          throw new Error("Your Gemini API key is on the Google AI Studio Free Tier (image generation limit is 0). Link billing on this key's project at aistudio.google.com/apikey — or paste a Paid / Tier 1 API key — then try again.");
        }
        throw new Error(rawMsg);
      }
      let imgData = '';
      if (isImagen) {
        const pred = (json.predictions || [])[0];
        if (!pred || !pred.bytesBase64Encoded) throw new Error('Model returned no image data.');
        lastNanoMime = pred.mimeType || 'image/png';
        imgData = pred.bytesBase64Encoded;
      } else {
        const parts = (json.candidates || []).flatMap((c) => c.content?.parts || []);
        const imgPart = parts.find((p) => (p.inlineData && p.inlineData.data) || (p.inline_data && p.inline_data.data));
        if (!imgPart) throw new Error('Model returned no image data.');
        const inline = imgPart.inlineData || imgPart.inline_data;
        lastNanoMime = inline.mimeType || inline.mime_type || 'image/png';
        imgData = inline.data;
      }
      lastNanoBlob = base64ToBlob(imgData, lastNanoMime);
      const dataUrl = `data:${lastNanoMime};base64,${imgData}`;
      $('nanoPreviewBox').innerHTML = `<img src="${dataUrl}" alt="Generated image" style="width:100%; border-radius:4px;"/>`;
      $('btnNanoDownload').setAttribute('href', dataUrl);
      $('nanoActions').style.display = 'flex';
      setStatus('nanoStatus', 'ok', `Generated with ${model}!`);
    } catch (err) {
      $('nanoPreviewBox').innerHTML = '<div style="padding:24px; color:var(--danger);">Generation failed.</div>';
      setStatus('nanoStatus', 'err', err.message);
    } finally { btn.disabled = false; btn.textContent = '✨ Generate Image with Nano Banana'; }
  });
  async function uploadNanoOutput(folder) {
    const ext = lastNanoMime.includes('jpeg') ? 'jpg' : 'png';
    return await uploadMediaFile(new File([lastNanoBlob], `nano-${Date.now()}.${ext}`, { type: lastNanoMime }), folder);
  }
  $('btnNanoToHero')?.addEventListener('click', async () => {
    try {
      const url = await uploadNanoOutput('hero');
      const nextOrder = allHeroSlides.reduce((m, s) => Math.max(m, s.sort_order || 0), 0) + 10;
      await sb.from('mgpack_hero_media').insert({ media_type: 'image', media_url: url, caption_top: 'Behind every great meal,', caption_bold: 'the right essentials.', link_url: 'products/index.html', sort_order: nextOrder, is_active: true });
      await loadHeroSlides();
      setStatus('nanoStatus', 'ok', 'Published live to Homepage Hero Slider!');
    } catch (err) { setStatus('nanoStatus', 'err', err.message); }
  });
  $('btnNanoToStorage')?.addEventListener('click', async () => {
    try {
      const url = await uploadNanoOutput('ai-generated');
      try { await navigator.clipboard.writeText(url); } catch (_) {}
      $('nanoSavedUrlBox').style.display = 'block';
      $('nanoSavedUrlBox').innerHTML = `<strong>Saved &amp; copied:</strong> <code>${esc(url)}</code>`;
    } catch (err) { setStatus('nanoStatus', 'err', err.message); }
  });

  // ---------- 8. SITE SETTINGS & ENQUIRIES & PASSWORD ----------
  function normalizeSocialUrl(raw) {
    const v = String(raw || '').trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(v)) return `https://${v}`;
    return '';
  }

  async function loadSettings() {
    const { data } = await sb.from('mgpack_site_settings').select('*').eq('id', 1).maybeSingle();
    if (!data) return;
    $('setPhoneDisplay').value = data.phone_display || '';
    $('setPhoneRaw').value = data.phone_raw || '';
    $('setWhatsapp').value = data.whatsapp_number || '';
    $('setEmail').value = data.email || '';
    $('setStreet').value = data.address_street || '';
    $('setLocality').value = data.address_locality || '';
    $('setRegion').value = data.address_region || '';
    $('setPostcode').value = data.address_postcode || '';
    $('setAddressFull').value = data.address_full || '';
    $('setHours').value = data.trading_hours || '';
    $('setArea').value = data.service_area_note || '';
    if ($('setSocialInstagram')) $('setSocialInstagram').value = data.social_instagram || '';
    if ($('setSocialFacebook')) $('setSocialFacebook').value = data.social_facebook || '';
    if ($('setSocialLinkedin')) $('setSocialLinkedin').value = data.social_linkedin || '';
    if ($('setSocialTiktok')) $('setSocialTiktok').value = data.social_tiktok || '';
    if ($('setSocialYoutube')) $('setSocialYoutube').value = data.social_youtube || '';
    if ($('setSocialX')) $('setSocialX').value = data.social_x || '';
  }
  $('settingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await sb.from('mgpack_site_settings').update({
      phone_display: $('setPhoneDisplay').value.trim(),
      phone_raw: $('setPhoneRaw').value.trim(),
      whatsapp_number: $('setWhatsapp').value.trim().replace(/\D/g, ''),
      email: $('setEmail').value.trim(),
      address_street: $('setStreet').value.trim(),
      address_locality: $('setLocality').value.trim(),
      address_region: $('setRegion').value.trim(),
      address_postcode: $('setPostcode').value.trim(),
      address_full: $('setAddressFull').value.trim(),
      trading_hours: $('setHours').value.trim(),
      service_area_note: $('setArea').value.trim(),
      social_instagram: normalizeSocialUrl($('setSocialInstagram')?.value),
      social_facebook: normalizeSocialUrl($('setSocialFacebook')?.value),
      social_linkedin: normalizeSocialUrl($('setSocialLinkedin')?.value),
      social_tiktok: normalizeSocialUrl($('setSocialTiktok')?.value),
      social_youtube: normalizeSocialUrl($('setSocialYoutube')?.value),
      social_x: normalizeSocialUrl($('setSocialX')?.value)
    }).eq('id', 1);
    if (error) setStatus('settingsStatus', 'err', error.message);
    else setStatus('settingsStatus', 'ok', 'Saved! Contact details and social links updated live across the site.');
  });

  async function loadEnquiries() {
    const { data } = await sb.from('mgpack_enquiries').select('*').order('created_at', { ascending: false }).limit(100);
    allEnquiries = data || [];
    $('countEnquiries').textContent = String(allEnquiries.length);
    $('adminEnquiriesTbody').innerHTML = allEnquiries.map((q) => {
      const dt = new Date(q.created_at).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const cleanPhone = (q.phone || '').replace(/[^\d]/g, '').replace(/^0/, '61');
      const waReply = cleanPhone ? `<a class="btn btn-outline btn-sm" href="https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Hi ${q.name}, thanks for your quote request to MG. Pack for ${q.business}.`)}" target="_blank" rel="noopener">WhatsApp</a>` : '';
      return `<tr>
        <td style="white-space:nowrap;"><strong>${esc(dt)}</strong><div style="font-size:11px; color:var(--quiet); max-width:140px; overflow:hidden; text-overflow:ellipsis;">${esc(q.source_page || 'Website')}</div></td>
        <td><strong>${esc(q.business)}</strong><div style="font-size:12px; color:var(--quiet);">${esc(q.name)}</div><div style="font-size:12px;"><a href="mailto:${esc(q.email)}" style="color:var(--emerald); text-decoration:underline;">${esc(q.email)}</a>${q.phone ? ` · ${esc(q.phone)}` : ''}</div></td>
        <td><span class="pill-ok">${esc(q.categories || 'General')}</span></td>
        <td style="max-width:360px; white-space:pre-wrap; font-size:12.5px;">${esc(q.message)}</td>
        <td style="white-space:nowrap;"><a class="btn btn-primary btn-sm" href="mailto:${esc(q.email)}?subject=${encodeURIComponent(`MG. Pack Quote — ${q.business}`)}">Reply Email</a> ${waReply} <button type="button" class="btn btn-danger btn-sm" data-del-enq="${q.id}">Delete</button></td>
      </tr>`;
    }).join('') || '<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--quiet);">No quotes yet.</td></tr>';
  }
  $('btnRefreshEnquiries')?.addEventListener('click', loadEnquiries);

  $('changePwForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: $('newPw').value });
    if (error) setStatus('pwStatus', 'err', error.message);
    else { setStatus('pwStatus', 'ok', 'Password updated.'); $('changePwForm').reset(); }
  });

  // ---------- GLOBAL ROW DELEGATION ----------
  document.addEventListener('click', async (e) => {
    const eh = e.target.closest('[data-edit-hero]');
    if (eh) { openHeroModal(allHeroSlides.find((s) => s.id === Number(eh.dataset.editHero))); return; }
    const dh = e.target.closest('[data-del-hero]');
    if (dh) { if (!confirm('Delete this hero slide?')) return; await sb.from('mgpack_hero_media').delete().eq('id', Number(dh.dataset.delHero)); await loadHeroSlides(); return; }

    const ec = e.target.closest('[data-edit-cat]');
    if (ec) { openCategoryModal(allCategories.find((c) => c.id === Number(ec.dataset.editCat))); return; }
    const dc = e.target.closest('[data-del-cat]');
    if (dc) { if (!confirm(`Delete category "${dc.dataset.delName}"?`)) return; await sb.from('mgpack_categories').delete().eq('id', Number(dc.dataset.delCat)); await loadCategories(); return; }

    const tp = e.target.closest('[data-toggle-popular]');
    if (tp) {
      const next = tp.dataset.popVal !== '1';
      await sb.from('mgpack_products').update({ is_popular: next, is_featured: next }).eq('id', Number(tp.dataset.togglePopular));
      await loadProducts();
      return;
    }
    const ep = e.target.closest('[data-edit-prod]');
    if (ep) { openProductModal(allProducts.find((p) => p.id === Number(ep.dataset.editProd))); return; }
    const dp = e.target.closest('[data-del-prod]');
    if (dp) { if (!confirm(`Delete product ${dp.dataset.delSku}?`)) return; await sb.from('mgpack_products').delete().eq('id', Number(dp.dataset.delProd)); await loadProducts(); return; }

    const indClear = e.target.closest('[data-ind-clear]');
    if (indClear) {
      const slug = indClear.dataset.indClear;
      $(`indImg-${slug}`).value = '';
      $(`indPrev-${slug}`).src = '../assets/images/hero-emerald-packaging.jpg';
      setStatus(`indStatus-${slug}`, 'ok', 'Image removed — click Save Industry Page to apply.');
      return;
    }
    const indSave = e.target.closest('[data-ind-save]');
    if (indSave) {
      const slug = indSave.dataset.indSave;
      const { error } = await sb.from('mgpack_industry_pages').update({
        hero_image_url: $(`indImg-${slug}`).value.trim(),
        title: $(`indTitle-${slug}`).value.trim(),
        subtitle: $(`indSub-${slug}`).value.trim(),
        default_skus: $(`indSkus-${slug}`).value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
      }).eq('slug', slug);
      if (error) setStatus(`indStatus-${slug}`, 'err', error.message);
      else setStatus(`indStatus-${slug}`, 'ok', 'Industry page saved & live!');
      return;
    }

    const ef = e.target.closest('[data-edit-faq]');
    if (ef) { openFaqModal(allFaqs.find((f) => f.id === Number(ef.dataset.editFaq))); return; }
    const df = e.target.closest('[data-del-faq]');
    if (df) { if (!confirm('Delete this FAQ?')) return; await sb.from('mgpack_faqs').delete().eq('id', Number(df.dataset.delFaq)); await loadFaqs(); return; }

    const exb = e.target.closest('[data-export-blog]');
    if (exb) {
      const b = allBlogs.find((x) => x.id === Number(exb.dataset.exportBlog));
      if (!b) return;
      const blob = new Blob([buildStaticBlogHtml(b)], { type: 'text/html;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${b.slug}.html`; a.click();
      return;
    }
    const eb = e.target.closest('[data-edit-blog]');
    if (eb) { openBlogModal(allBlogs.find((b) => b.id === Number(eb.dataset.editBlog))); return; }
    const db = e.target.closest('[data-del-blog]');
    if (db) { if (!confirm(`Delete blog "${db.dataset.delTitle}"?`)) return; await sb.from('mgpack_blogs').delete().eq('id', Number(db.dataset.delBlog)); await loadBlogs(); return; }

    const de = e.target.closest('[data-del-enq]');
    if (de) { if (!confirm('Delete this quote record?')) return; await sb.from('mgpack_enquiries').delete().eq('id', Number(de.dataset.delEnq)); await loadEnquiries(); }
  });

  checkSession();
})();

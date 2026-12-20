/* ==========================================================================
   MG. Pack Admin CMS Controller (Supabase Auth + Postgres RLS + Storage)
   ========================================================================== */
(function () {
  'use strict';

  const cfg = window.MGPACK_CONFIG;
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);

  const CAT_NAMES = {
    'plastic-containers': 'Plastic Containers',
    'aluminum-foil-trays': 'Aluminum Foil & Trays',
    'food-handling-gloves': 'Food-Handling Gloves',
    'cling-wrap': 'Cling Wrap'
  };

  let allProducts = [];
  let allBlogs = [];
  let allEnquiries = [];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const resolveImg = (u) => {
    if (!u) return '../assets/images/hero-emerald-packaging.jpg';
    if (/^https?:\/\//i.test(u)) return u;
    return '../' + u.replace(/^\/+/, '');
  };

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

  function slugify(str) {
    return String(str || '').toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
  }

  // ---------- Image Upload to Supabase Storage (mgpack-media) ----------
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

  // ---------- Auth State & Admin Role Verification ----------
  async function checkSession() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      $('adminLoginSection').style.display = 'block';
      $('adminDashboard').style.display = 'none';
      $('adminLogoutBtn').style.display = 'none';
      $('adminUserEmail').textContent = '';
      return;
    }

    // Verify user is on public.mgpack_admins allowlist
    const { data: adminRow, error } = await sb.from('mgpack_admins').select('email').eq('user_id', session.user.id).maybeSingle();
    if (error || !adminRow) {
      await sb.auth.signOut();
      setStatus('loginStatus', 'err', 'This account is not authorised as an MG. Pack administrator.');
      return;
    }

    $('adminLoginSection').style.display = 'none';
    $('adminDashboard').style.display = 'block';
    $('adminLogoutBtn').style.display = 'inline-flex';
    $('adminUserEmail').textContent = session.user.email;
    await loadAllData();
  }

  $('adminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearStatus('loginStatus');
    const btn = $('loginSubmitBtn');
    btn.disabled = true; btn.textContent = 'Signing in…';
    const { error } = await sb.auth.signInWithPassword({
      email: $('loginEmail').value.trim(),
      password: $('loginPassword').value
    });
    btn.disabled = false; btn.textContent = 'Sign In';
    if (error) {
      setStatus('loginStatus', 'err', error.message || 'Invalid credentials.');
      return;
    }
    await checkSession();
  });

  $('adminLogoutBtn').addEventListener('click', async () => {
    await sb.auth.signOut();
    await checkSession();
  });

  // ---------- Tabs & Modals ----------
  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
      document.querySelectorAll('.admin-panel').forEach((p) => p.classList.toggle('is-active', p.id === `panel-${tab.dataset.tab}`));
    });
  });

  document.querySelectorAll('[data-close-modal]').forEach((b) => {
    b.addEventListener('click', () => $(b.dataset.closeModal).classList.remove('is-open'));
  });

  // ---------- Load All CMS Data ----------
  async function loadAllData() {
    await Promise.all([loadProducts(), loadBlogs(), loadSettings(), loadEnquiries()]);
  }

  // ---------- 1. PRODUCTS CRUD ----------
  async function loadProducts() {
    const { data, error } = await sb.from('mgpack_products').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true });
    if (error) return;
    allProducts = data || [];
    $('countProducts').textContent = String(allProducts.length);
    renderProductsTable();
  }

  function renderProductsTable() {
    const q = ($('adminProductSearch').value || '').trim().toLowerCase();
    const rows = allProducts.filter((p) => !q || `${p.sku} ${p.name} ${p.category_name} ${p.sub_group}`.toLowerCase().includes(q));
    $('adminProductsTbody').innerHTML = rows.map((p) => `
      <tr>
        <td><img class="admin-thumb" src="${resolveImg(p.image_url)}" alt=""/></td>
        <td><span class="sku-badge">${esc(p.sku)}</span></td>
        <td><strong>${esc(p.name)}</strong><div style="font-size:12px; color:var(--quiet);">${esc(p.dimensions)} · ${(p.uoms || []).join(' / ')}</div></td>
        <td>${esc(p.category_name)}</td>
        <td>${p.is_active ? '<span class="pill-ok">Live</span>' : '<span class="pill-muted">Hidden</span>'} ${p.is_featured ? '<span class="pill-ok" style="background:rgba(201,162,63,0.2); color:var(--gold-text);">Featured</span>' : ''}</td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-sm" data-edit-prod="${p.id}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-prod="${p.id}" data-del-sku="${esc(p.sku)}">Delete</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--quiet);">No products found.</td></tr>';
  }
  $('adminProductSearch').addEventListener('input', renderProductsTable);

  function openProductModal(prod) {
    clearStatus('productFormStatus');
    $('prodImgFile').value = '';
    if (prod) {
      $('productModalTitle').textContent = `Edit Product — ${prod.sku}`;
      $('prodId').value = prod.id;
      $('prodSku').value = prod.sku;
      $('prodCat').value = prod.category_slug;
      $('prodName').value = prod.name;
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
      $('prodFeatured').checked = Boolean(prod.is_featured);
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

  $('btnNewProduct').addEventListener('click', () => openProductModal(null));
  $('btnNewProduct2').addEventListener('click', () => openProductModal(null));

  $('prodImgFile').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const btn = $('saveProductBtn');
    btn.disabled = true; btn.textContent = 'Uploading image…';
    try {
      const publicUrl = await uploadMediaFile(file, 'products');
      $('prodImgUrl').value = publicUrl;
      $('prodImgPreview').src = publicUrl;
      setStatus('productFormStatus', 'ok', 'Image uploaded to Supabase Storage.');
    } catch (err) {
      setStatus('productFormStatus', 'err', `Image upload failed: ${err.message}`);
    } finally {
      btn.disabled = false; btn.textContent = 'Save Product';
    }
  });
  $('prodImgUrl').addEventListener('input', (e) => { if (e.target.value) $('prodImgPreview').src = resolveImg(e.target.value); });

  $('productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearStatus('productFormStatus');
    const btn = $('saveProductBtn');
    btn.disabled = true; btn.textContent = 'Saving…';

    const catSlug = $('prodCat').value;
    const payload = {
      sku: $('prodSku').value.trim().toUpperCase(),
      name: $('prodName').value.trim(),
      category_slug: catSlug,
      category_name: CAT_NAMES[catSlug] || catSlug,
      sub_group: $('prodSubGroup').value.trim(),
      dimensions: $('prodDims').value.trim(),
      material: $('prodMaterial').value.trim(),
      sort_order: parseInt($('prodSort').value, 10) || 100,
      uoms: $('prodUoms').value.split(',').map((x) => x.trim()).filter(Boolean),
      badges: $('prodBadges').value.split(',').map((x) => x.trim()).filter(Boolean),
      image_url: $('prodImgUrl').value.trim() || `assets/images/${catSlug}.jpg`,
      summary: $('prodSummary').value.trim(),
      description: $('prodDesc').value.trim(),
      is_active: $('prodActive').checked,
      is_featured: $('prodFeatured').checked
    };
    if (!payload.uoms.length) payload.uoms = ['Carton'];

    const id = $('prodId').value;
    const res = id
      ? await sb.from('mgpack_products').update(payload).eq('id', Number(id))
      : await sb.from('mgpack_products').insert(payload);

    btn.disabled = false; btn.textContent = 'Save Product';
    if (res.error) {
      setStatus('productFormStatus', 'err', res.error.message);
      return;
    }
    $('productModal').classList.remove('is-open');
    await loadProducts();
  });

  // ---------- 2. BLOGS CRUD ----------
  async function loadBlogs() {
    const { data, error } = await sb.from('mgpack_blogs').select('*').order('published_at', { ascending: false });
    if (error) return;
    allBlogs = data || [];
    $('countBlogs').textContent = String(allBlogs.length);
    $('adminBlogsTbody').innerHTML = allBlogs.map((b) => `
      <tr>
        <td><img class="admin-thumb" src="${resolveImg(b.cover_image_url)}" alt=""/></td>
        <td><strong>${esc(b.title)}</strong><div style="font-size:12px; color:var(--quiet);">/blog/post.html?slug=${esc(b.slug)}</div></td>
        <td>${esc(b.category)}</td>
        <td>${b.is_published ? '<span class="pill-ok">Published</span>' : '<span class="pill-muted">Draft</span>'}</td>
        <td style="white-space:nowrap;">
          <a class="btn btn-outline btn-sm" href="../blog/post.html?slug=${encodeURIComponent(b.slug)}" target="_blank">View ↗</a>
          <button type="button" class="btn btn-outline btn-sm" data-edit-blog="${b.id}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-blog="${b.id}" data-del-title="${esc(b.title)}">Delete</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--quiet);">No blog posts yet.</td></tr>';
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
      $('blogImgPreview').src = '../assets/images/hero-emerald-packaging.jpg';
    }
    $('blogModal').classList.add('is-open');
  }

  $('btnNewBlog').addEventListener('click', () => openBlogModal(null));
  $('btnNewBlog2').addEventListener('click', () => openBlogModal(null));
  $('blogTitle').addEventListener('input', () => {
    if (!$('blogId').value) $('blogSlug').value = slugify($('blogTitle').value);
  });

  document.querySelectorAll('[data-insert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ta = $('blogContent');
      const snippet = btn.getAttribute('data-insert').replace(/\\n/g, '\n');
      const start = ta.selectionStart || ta.value.length;
      ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(ta.selectionEnd || start);
      ta.focus();
    });
  });

  $('blogImgFile').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const btn = $('saveBlogBtn');
    btn.disabled = true; btn.textContent = 'Uploading cover…';
    try {
      const publicUrl = await uploadMediaFile(file, 'blogs');
      $('blogImgUrl').value = publicUrl;
      $('blogImgPreview').src = publicUrl;
      setStatus('blogFormStatus', 'ok', 'Cover image uploaded to Supabase Storage.');
    } catch (err) {
      setStatus('blogFormStatus', 'err', `Cover upload failed: ${err.message}`);
    } finally {
      btn.disabled = false; btn.textContent = 'Save Article';
    }
  });

  $('blogForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearStatus('blogFormStatus');
    const btn = $('saveBlogBtn');
    btn.disabled = true; btn.textContent = 'Saving…';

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
    const res = id
      ? await sb.from('mgpack_blogs').update(payload).eq('id', Number(id))
      : await sb.from('mgpack_blogs').insert(payload);

    btn.disabled = false; btn.textContent = 'Save Article';
    if (res.error) { setStatus('blogFormStatus', 'err', res.error.message); return; }
    $('blogModal').classList.remove('is-open');
    await loadBlogs();
  });

  // ---------- 3. SITE SETTINGS (ADDRESS & PHONE) ----------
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
  }

  $('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearStatus('settingsStatus');
    const btn = $('saveSettingsBtn');
    btn.disabled = true; btn.textContent = 'Saving…';

    const payload = {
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
      service_area_note: $('setArea').value.trim()
    };

    const { error } = await sb.from('mgpack_site_settings').update(payload).eq('id', 1);
    btn.disabled = false; btn.textContent = 'Save Live Site Settings';
    if (error) setStatus('settingsStatus', 'err', error.message);
    else setStatus('settingsStatus', 'ok', 'Saved! Your updated phone number and address are now live across the website.');
  });

  // ---------- 4. QUOTES & ENQUIRIES INBOX ----------
  async function loadEnquiries() {
    const { data } = await sb.from('mgpack_enquiries').select('*').order('created_at', { ascending: false }).limit(100);
    allEnquiries = data || [];
    $('countEnquiries').textContent = String(allEnquiries.length);
    $('adminEnquiriesTbody').innerHTML = allEnquiries.map((q) => {
      const dt = new Date(q.created_at).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const cleanPhone = (q.phone || '').replace(/[^\d]/g, '').replace(/^0/, '61');
      const waReply = cleanPhone ? `<a class="btn btn-outline btn-sm" href="https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Hi ${q.name}, thanks for your quote request to MG. Pack for ${q.business}.`)}" target="_blank" rel="noopener">WhatsApp</a>` : '';
      return `
      <tr>
        <td style="white-space:nowrap;"><strong>${esc(dt)}</strong><div style="font-size:11px; color:var(--quiet); max-width:140px; overflow:hidden; text-overflow:ellipsis;">${esc(q.source_page || 'Website')}</div></td>
        <td><strong>${esc(q.business)}</strong><div style="font-size:12px; color:var(--quiet);">${esc(q.name)}</div><div style="font-size:12px;"><a href="mailto:${esc(q.email)}" style="color:var(--emerald); text-decoration:underline;">${esc(q.email)}</a>${q.phone ? ` · <a href="tel:${esc(q.phone)}" style="font-weight:600;">${esc(q.phone)}</a>` : ''}</div></td>
        <td><span class="pill-ok">${esc(q.categories || 'General')}</span></td>
        <td style="max-width:360px; white-space:pre-wrap; font-size:12.5px; line-height:1.5;">${esc(q.message)}</td>
        <td style="white-space:nowrap;">
          <a class="btn btn-primary btn-sm" href="mailto:${esc(q.email)}?subject=${encodeURIComponent(`MG. Pack Trade Quote — ${q.business}`)}">Reply Email</a>
          ${waReply}
          <button type="button" class="btn btn-danger btn-sm" data-del-enq="${q.id}">Delete</button>
        </td>
      </tr>`;
    }).join('') || '<tr><td colspan="5" style="text-align:center; padding:28px; color:var(--quiet);">No quote requests yet. Quotes submitted via the Quote List Drawer or Contact page will appear here immediately.</td></tr>';
  }
  $('btnRefreshEnquiries')?.addEventListener('click', loadEnquiries);

  // ---------- 5. CHANGE PASSWORD ----------
  $('changePwForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearStatus('pwStatus');
    const { error } = await sb.auth.updateUser({ password: $('newPw').value });
    if (error) setStatus('pwStatus', 'err', error.message);
    else { setStatus('pwStatus', 'ok', 'Password updated successfully.'); $('changePwForm').reset(); }
  });

  // ---------- Row Actions Delegation ----------
  document.addEventListener('click', async (e) => {
    const ep = e.target.closest('[data-edit-prod]');
    if (ep) { openProductModal(allProducts.find((p) => p.id === Number(ep.dataset.editProd))); return; }
    const dp = e.target.closest('[data-del-prod]');
    if (dp) {
      if (!confirm(`Delete product ${dp.dataset.delSku}? This removes it from the live website immediately.`)) return;
      await sb.from('mgpack_products').delete().eq('id', Number(dp.dataset.delProd));
      await loadProducts();
      return;
    }
    const eb = e.target.closest('[data-edit-blog]');
    if (eb) { openBlogModal(allBlogs.find((b) => b.id === Number(eb.dataset.editBlog))); return; }
    const db = e.target.closest('[data-del-blog]');
    if (db) {
      if (!confirm(`Delete blog post "${db.dataset.delTitle}"?`)) return;
      await sb.from('mgpack_blogs').delete().eq('id', Number(db.dataset.delBlog));
      await loadBlogs();
      return;
    }
    const de = e.target.closest('[data-del-enq]');
    if (de) {
      if (!confirm('Delete this enquiry record?')) return;
      await sb.from('mgpack_enquiries').delete().eq('id', Number(de.dataset.delEnq));
      await loadEnquiries();
    }
  });

  checkSession();
})();

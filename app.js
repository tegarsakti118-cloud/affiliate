/* =========================================
   MASTERJIRO PICKS v1.5.1
   Product Detail Fix
   Supabase + Admin + Image Upload
   ========================================= */

/* SUPABASE CONFIGURATION */
const SUPABASE_URL = 'https://heshjfniqkbievzsbkkz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VY8Moep9VwBYCRWk7fffdw_oiv3ozPI';

const configured =
  SUPABASE_URL.startsWith('https://') &&
  !SUPABASE_URL.includes('YOUR_') &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_ANON_KEY.includes('YOUR_');

const db = configured && window.supabase
  ? window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY
    )
  : null;

/* GLOBAL VARIABLES */
const $ = (id) => document.getElementById(id);

let products = [];
let activeCategory = 'all';
let editingId = null;
let session = null;
let selectedImageFile = null;
let previewObjectUrl = null;
let uploadedImagePath = null;

const PAGE_SIZE = 12;
let visibleProductCount = PAGE_SIZE;
let filteredProducts = [];
let currentDetailProduct = null;

const STORAGE_BUCKET = 'product-images';
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

/* HELPERS */
const money = (n) => {
  if (n === null || n === undefined || n === '') {
    return 'Cek harga';
  }

  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(n));
};

const escapeHTML = (s = '') => {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
};

const validHttpUrl = (value) => {
  try {
    const u = new URL(value);
    return ['http:', 'https:'].includes(u.protocol);
  } catch {
    return false;
  }
};

function toast(message) {
  const el = $('toast');
  if (!el) return;

  el.textContent = message;
  el.classList.add('show');

  setTimeout(() => {
    el.classList.remove('show');
  }, 2600);
}

/* CONFIG WARNING */
function showConfigWarning() {
  const grid = $('productGrid');

  if (grid) {
    grid.innerHTML = `
      <div class="loading-state">
        <strong>Website belum terhubung ke Supabase.</strong>
        <p>
          Isi SUPABASE_URL dan SUPABASE_ANON_KEY
          di file app.js.
        </p>
      </div>
    `;
  }

  if ($('catalogCount')) {
    $('catalogCount').textContent = 'Setup diperlukan';
  }
}

/* =========================================
   PRODUCT DATA
   ========================================= */

async function loadProducts() {
  if (!db) {
    showConfigWarning();
    return;
  }

  const { data, error } = await db
    .from('products')
    .select(`
      id,
      name,
      slug,
      description,
      category,
      image_url,
      price,
      marketplace,
      product_url,
      video_url,
      is_featured,
      is_active,
      click_count,
      created_at
    `)
    .eq('is_active', true)
    .order('is_featured', {
      ascending: false
    })
    .order('created_at', {
      ascending: false
    });

  if (error) {
    $('productGrid').innerHTML = `
      <div class="loading-state">
        Gagal memuat katalog:
        ${escapeHTML(error.message)}
      </div>
    `;
    return;
  }

  products = data || [];

  renderCategories();
  renderProducts();
}

/* CATEGORIES */
function renderCategories() {
  const categories = [
    ...new Set(
      products
        .map(p => p.category)
        .filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b));

  $('categoryFilters').innerHTML = `
    <button
      class="category-chip ${
        activeCategory === 'all' ? 'active' : ''
      }"
      data-category="all"
    >
      Semua
    </button>

    ${categories.map(c => `
      <button
        class="category-chip ${
          activeCategory === c ? 'active' : ''
        }"
        data-category="${escapeHTML(c)}"
      >
        ${escapeHTML(c)}
      </button>
    `).join('')}
  `;
}

/* =========================================
   PRODUCT SLUG AND URL
   ========================================= */

function productSlug(p) {
  return String(p.slug || p.name || 'produk')
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function productDetailUrl(p) {
  return `${location.origin}/product/${encodeURIComponent(
    productSlug(p)
  )}`;
}

/* =========================================
   PRODUCT CARD
   ========================================= */

function productCard(p) {
  return `
    <article class="product-card">

      <a
        class="product-card-open"
        href="/product/${encodeURIComponent(productSlug(p))}"
        aria-label="Lihat detail ${escapeHTML(p.name)}"
      >

        <div class="product-image">

          ${
            p.image_url && validHttpUrl(p.image_url)
              ? `
                <img
                  src="${escapeHTML(p.image_url)}"
                  alt="${escapeHTML(p.name)}"
                  loading="lazy"
                >
              `
              : `
                <div class="image-placeholder">M.</div>
              `
          }

          ${
            p.is_featured
              ? '<span class="product-badge">JIRO PICK</span>'
              : ''
          }

        </div>

        <div class="product-content">

          <div class="product-category">
            ${escapeHTML(p.category || 'Pilihan')}
          </div>

          <h3>${escapeHTML(p.name)}</h3>

          <p class="product-description">
            ${escapeHTML(
              p.description || 'Pilihan produk dari MASTERJIRO.'
            )}
          </p>

          <div class="product-meta">
            <strong class="product-price">
              ${money(p.price)}
            </strong>

            <span class="product-market">
              ${escapeHTML(p.marketplace || 'Marketplace')}
            </span>
          </div>

          <span class="product-link">
            Lihat detail <span>↗</span>
          </span>

        </div>

      </a>

    </article>
  `;
}

/* =========================================
   PRODUCT DETAIL
   ========================================= */

function renderProductDetail(p) {
  currentDetailProduct = p;

  document.body.classList.add('product-detail-mode');

  $('productDetailView').classList.remove('hidden');

  $('productDetailContent').innerHTML = `
    <div class="detail-layout">

      <div class="detail-image">

        ${
          p.image_url && validHttpUrl(p.image_url)
            ? `
              <img
                src="${escapeHTML(p.image_url)}"
                alt="${escapeHTML(p.name)}"
              >
            `
            : `
              <div class="image-placeholder">M.</div>
            `
        }

        ${
          p.is_featured
            ? '<span class="product-badge">JIRO PICK</span>'
            : ''
        }

      </div>

      <div class="detail-info">

        <div class="eyebrow">
          MASTERJIRO PICKS ·
          ${escapeHTML(p.category || 'PILIHAN')}
        </div>

        <h1>${escapeHTML(p.name)}</h1>

        <div class="detail-meta">
          <strong>${money(p.price)}</strong>

          <span>
            ${escapeHTML(p.marketplace || 'Marketplace')}
          </span>
        </div>

        <p class="detail-description">
          ${escapeHTML(
            p.description || 'Pilihan produk dari MASTERJIRO.'
          )}
        </p>

        <a
          class="button button-dark detail-buy"
          href="${
            validHttpUrl(p.product_url)
              ? escapeHTML(p.product_url)
              : '#'
          }"
          target="_blank"
          rel="sponsored nofollow noopener"
          data-product-id="${p.id}"
        >
          Lihat di
          ${escapeHTML(p.marketplace || 'Marketplace')}
          ↗
        </a>

        ${
          p.video_url && validHttpUrl(p.video_url)
            ? `
              <a
                class="detail-video"
                href="${escapeHTML(p.video_url)}"
                target="_blank"
                rel="noopener"
              >
                Tonton pembahasan video ↗
              </a>
            `
            : ''
        }

        <button
          class="detail-share"
          id="copyProductLink"
          type="button"
        >
          Salin link halaman produk
        </button>

        <p class="affiliate-note">
          Tautan ini dapat berupa tautan afiliasi.
          MASTERJIRO mungkin menerima komisi jika kamu
          membeli melalui tautan tersebut, tanpa biaya
          tambahan bagimu.
        </p>

      </div>

    </div>
  `;

  $('copyProductLink').addEventListener(
    'click',
    async () => {
      try {
        await navigator.clipboard.writeText(
          productDetailUrl(p)
        );

        toast('Link produk berhasil disalin');
      } catch {
        toast(
          'Gagal menyalin. Salin URL dari address bar.'
        );
      }
    }
  );

  window.scrollTo({
    top: 0,
    behavior: 'instant'
  });
}

/* =========================================
   CATALOG VIEW
   ========================================= */

function showCatalog() {
  document.body.classList.remove('product-detail-mode');

  $('productDetailView').classList.add('hidden');

  currentDetailProduct = null;
}

/* =========================================
   PRODUCT ROUTING
   ========================================= */

async function routeProductPage() {
  const match = location.pathname.match(
    /^\/product\/([^/]+)\/?$/
  );

  if (!match) return;

  /*
   * PENTING:
   * Aktifkan mode detail SEGERA.
   * Homepage tidak boleh terlihat ketika
   * browser sedang mengambil data produk.
   */

  document.body.classList.add('product-detail-mode');

  $('productDetailView').classList.remove('hidden');

  $('productDetailContent').innerHTML = `
    <div class="loading-state">
      <span class="loader"></span>
      <p>Memuat detail produk...</p>
    </div>
  `;

  let slug;

  try {
    slug = decodeURIComponent(match[1]);
  } catch {
    slug = match[1];
  }

  if (!db) {
    $('productDetailContent').innerHTML = `
      <div class="empty-state">
        <h2>Koneksi belum tersedia</h2>
        <p>Website belum terhubung ke Supabase.</p>

        <a class="button button-dark" href="/">
          Kembali ke katalog
        </a>
      </div>
    `;

    return;
  }

  const { data, error } = await db
    .from('products')
    .select(`
      id,
      name,
      slug,
      description,
      category,
      image_url,
      price,
      marketplace,
      product_url,
      video_url,
      is_featured,
      is_active,
      click_count,
      created_at
    `)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !data) {
    $('productDetailContent').innerHTML = `
      <div class="empty-state">
        <h2>Produk tidak ditemukan</h2>

        <p>
          Link mungkin salah atau produk
          sudah tidak tersedia.
        </p>

        <a class="button button-dark" href="/">
          Kembali ke katalog
        </a>
      </div>
    `;

    document.title =
      'Produk tidak ditemukan — MASTERJIRO PICKS';

    return;
  }

  renderProductDetail(data);

  document.title =
    `${data.name} — MASTERJIRO PICKS`;

  const desc = (
    data.description || 'Pilihan produk dari MASTERJIRO.'
  ).slice(0, 155);

  document
    .querySelector('meta[name=description]')
    ?.setAttribute('content', desc);
}

/* =========================================
   LOAD MORE
   ========================================= */

function updateLoadMore() {
  const button = $('loadMoreProducts');

  if (!button) return;

  const remaining =
    filteredProducts.length - visibleProductCount;

  button.classList.toggle(
    'hidden',
    remaining <= 0
  );

  button.textContent = remaining > 0
    ? `Muat lebih banyak (${remaining} lagi)`
    : 'Semua produk ditampilkan';
}

function renderProducts() {
  const query = $('searchInput')
    .value
    .trim()
    .toLowerCase();

  let list = products.filter(p => {
    const categoryMatch =
      activeCategory === 'all' ||
      p.category === activeCategory;

    const searchMatch = [
      p.name,
      p.description,
      p.category,
      p.marketplace
    ]
      .join(' ')
      .toLowerCase()
      .includes(query);

    return categoryMatch && searchMatch;
  });

  const sort = $('sortSelect').value;

  if (sort === 'newest') {
    list.sort(
      (a, b) =>
        new Date(b.created_at) -
        new Date(a.created_at)
    );
  }

  if (sort === 'price-low') {
    list.sort(
      (a, b) =>
        (a.price ?? Infinity) -
        (b.price ?? Infinity)
    );
  }

  if (sort === 'price-high') {
    list.sort(
      (a, b) =>
        (b.price ?? -Infinity) -
        (a.price ?? -Infinity)
    );
  }

  if (sort === 'featured') {
    list.sort(
      (a, b) =>
        Number(b.is_featured) -
        Number(a.is_featured)
    );
  }

  filteredProducts = list;
  visibleProductCount = PAGE_SIZE;

  $('catalogCount').textContent =
    `${list.length} produk tersedia`;

  $('productGrid').classList.toggle(
    'hidden',
    !list.length
  );

  $('emptyState').classList.toggle(
    'hidden',
    !!list.length
  );

  $('productGrid').innerHTML = list
    .slice(0, visibleProductCount)
    .map(productCard)
    .join('');

  updateLoadMore();
}

function loadMoreProducts() {
  visibleProductCount = Math.min(
    visibleProductCount + PAGE_SIZE,
    filteredProducts.length
  );

  $('productGrid').innerHTML = filteredProducts
    .slice(0, visibleProductCount)
    .map(productCard)
    .join('');

  updateLoadMore();
}

/* =========================================
   CATALOG EVENTS
   ========================================= */

$('loadMoreProducts').addEventListener(
  'click',
  loadMoreProducts
);

$('categoryFilters').addEventListener(
  'click',
  e => {
    const b = e.target.closest('[data-category]');

    if (!b) return;

    activeCategory = b.dataset.category;

    renderCategories();
    renderProducts();
  }
);

$('searchInput').addEventListener(
  'input',
  renderProducts
);

$('sortSelect').addEventListener(
  'change',
  renderProducts
);

$('resetFilters').addEventListener(
  'click',
  () => {
    $('searchInput').value = '';
    activeCategory = 'all';

    renderCategories();
    renderProducts();
  }
);

/* =========================================
   CLICK TRACKING
   ========================================= */

async function trackProductClick(id) {
  if (!db || !id) return;

  try {
    await db.rpc(
      'track_product_click',
      {
        p_product_id: id
      }
    );
  } catch (err) {
    console.warn('Click tracking failed', err);
  }
}

$('productGrid').addEventListener(
  'click',
  e => {
    const a = e.target.closest('[data-product-id]');
    if (!a) return;

    trackProductClick(a.dataset.productId);
  }
);

$('productDetailContent').addEventListener(
  'click',
  e => {
    const a = e.target.closest('[data-product-id]');
    if (!a) return;

    trackProductClick(a.dataset.productId);
  }
);

/* =========================================
   ADMIN MODAL
   ========================================= */

function openAdmin() {
  $('adminModal').classList.remove('hidden');

  document.body.style.overflow = 'hidden';

  if (db) {
    checkSession();
  } else {
    $('adminLogin').classList.remove('hidden');

    $('adminLogin').innerHTML = `
      <p>
        Konfigurasi Supabase belum diisi.
        Isi URL dan anon key di app.js terlebih dahulu.
      </p>
    `;
  }
}

function closeAdmin() {
  $('adminModal').classList.add('hidden');
  document.body.style.overflow = '';
}

$('adminOpen').addEventListener('click', openAdmin);
$('adminClose').addEventListener('click', closeAdmin);

$('adminModal').addEventListener(
  'click',
  e => {
    if (e.target === $('adminModal')) {
      closeAdmin();
    }
  }
);

/* =========================================
   AUTHENTICATION
   ========================================= */

async function checkSession() {
  const { data } = await db.auth.getSession();

  session = data.session;

  setAdminView(!!session);

  if (session) {
    loadAdminData();
  }
}

function setAdminView(logged) {
  $('adminLogin').classList.toggle(
    'hidden',
    logged
  );

  $('adminDashboard').classList.toggle(
    'hidden',
    !logged
  );

  $('productForm').classList.add('hidden');
}

$('loginForm').addEventListener(
  'submit',
  async e => {
    e.preventDefault();

    $('loginMessage').textContent =
      'Memeriksa akun...';

    const { data, error } =
      await db.auth.signInWithPassword({
        email: $('loginEmail').value.trim(),
        password: $('loginPassword').value
      });

    if (error) {
      $('loginMessage').textContent =
        error.message;

      return;
    }

    session = data.session;

    setAdminView(true);
    loadAdminData();
  }
);

/* =========================================
   ADMIN DATA
   ========================================= */

async function loadAdminData() {
  if (!session) return;

  const { data, error } = await db
    .from('products')
    .select('*')
    .order('created_at', {
      ascending: false
    });

  if (error) {
    toast('Gagal memuat data admin');
    return;
  }

  const all = data || [];

  $('statProducts').textContent =
    all.filter(p => p.is_active).length;

  $('statClicks').textContent =
    all.reduce(
      (n, p) => n + Number(p.click_count || 0),
      0
    ).toLocaleString('id-ID');

  $('adminProductList').innerHTML = all.length
    ? all.map(p => `
        <div class="admin-row">

          <div class="admin-row-main">
            <strong>${escapeHTML(p.name)}</strong>

            <small>
              ${escapeHTML(p.category || 'Tanpa kategori')}
              ·
              ${p.is_active ? 'Aktif' : 'Disembunyikan'}
              ·
              ${Number(p.click_count || 0)} klik
            </small>
          </div>

          <div class="admin-row-actions">

            <button
              class="small-button"
              data-edit="${p.id}"
            >
              Edit
            </button>

            <button
              class="small-button danger"
              data-delete="${p.id}"
            >
              Hapus
            </button>

          </div>

        </div>
      `).join('')
    : `
      <p class="form-message">
        Belum ada produk. Tambahkan produk pertama.
      </p>
    `;
}

/* =========================================
   ADMIN EDIT / DELETE
   ========================================= */

$('adminProductList').addEventListener(
  'click',
  async e => {
    const edit = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-delete]');

    if (edit) {
      let record = products.find(
        x => x.id === edit.dataset.edit
      );

      if (!record) {
        const { data } = await db
          .from('products')
          .select('*')
          .eq('id', edit.dataset.edit)
          .single();

        record = data;
      }

      if (record) {
        fillProductForm(record);
      }

      return;
    }

    if (del) {
      if (!confirm('Hapus produk ini?')) return;

      const { error } = await db
        .from('products')
        .delete()
        .eq('id', del.dataset.delete);

      if (error) {
        toast(error.message);
        return;
      }

      toast('Produk dihapus');

      await loadAdminData();
      await loadProducts();
    }
  }
);

/* =========================================
   IMAGE UPLOAD
   ========================================= */

function setImagePreview(url = '') {
  const img = $('productImagePreview');
  const placeholder = $('productImagePlaceholder');

  if (
    url &&
    (
      validHttpUrl(url) ||
      url.startsWith('blob:')
    )
  ) {
    img.src = url;

    img.classList.remove('hidden');
    placeholder.classList.add('hidden');
  } else {
    img.removeAttribute('src');

    img.classList.add('hidden');
    placeholder.classList.remove('hidden');
  }
}

function resetImagePicker() {
  selectedImageFile = null;
  uploadedImagePath = null;

  $('productImageFile').value = '';

  $('imageUploadStatus').textContent =
    'Pilih gambar dari galeri HP. Maksimal 5 MB.';

  $('uploadImageButton').disabled = false;

  $('uploadImageButton').textContent =
    'Upload ke Supabase';

  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
}

function imageExtension(file) {
  const map = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
  };

  return map[file.type] || null;
}

function storagePathFromUrl(url) {
  if (!url || !validHttpUrl(url)) return null;

  try {
    const parsed = new URL(url);

    const marker =
      `/storage/v1/object/public/${STORAGE_BUCKET}/`;

    const index = parsed.pathname.indexOf(marker);

    return index >= 0
      ? decodeURIComponent(
          parsed.pathname.slice(index + marker.length)
        )
      : null;
  } catch {
    return null;
  }
}

async function uploadSelectedImage() {
  if (!selectedImageFile) {
    return $('productImage').value.trim() || null;
  }

  if (!db || !session) {
    throw new Error(
      'Login admin diperlukan untuk upload gambar.'
    );
  }

  const ext = imageExtension(selectedImageFile);

  if (!ext) {
    throw new Error(
      'Format gambar harus JPG, PNG, WEBP, atau GIF.'
    );
  }

  const path =
    `products/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  $('imageUploadStatus').textContent =
    'Mengunggah gambar...';

  $('uploadImageButton').disabled = true;

  const { error } = await db
    .storage
    .from(STORAGE_BUCKET)
    .upload(
      path,
      selectedImageFile,
      {
        cacheControl: '3600',
        upsert: false,
        contentType: selectedImageFile.type
      }
    );

  $('uploadImageButton').disabled = false;

  if (error) {
    $('imageUploadStatus').textContent =
      'Upload gagal.';

    throw error;
  }

  const { data } = db
    .storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(path);

  uploadedImagePath = path;

  $('productImage').value = data.publicUrl;

  selectedImageFile = null;
  $('productImageFile').value = '';

  $('imageUploadStatus').textContent =
    'Gambar berhasil diupload.';

  toast('Foto berhasil diupload');

  return data.publicUrl;
}

/* IMAGE INPUT EVENTS */
$('productImageFile').addEventListener(
  'change',
  e => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!imageExtension(file)) {
      toast('Format harus JPG, PNG, WEBP, atau GIF');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      toast('Ukuran gambar maksimal 5 MB');
      e.target.value = '';
      return;
    }

    selectedImageFile = file;

    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
    }

    previewObjectUrl = URL.createObjectURL(file);

    setImagePreview(previewObjectUrl);

    $('imageUploadStatus').textContent =
      `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB · siap diupload`;
  }
);

$('uploadImageButton').addEventListener(
  'click',
  async () => {
    if (!selectedImageFile) {
      toast('Pilih foto dari galeri terlebih dahulu');
      return;
    }

    try {
      await uploadSelectedImage();
    } catch (err) {
      $('imageUploadStatus').textContent =
        err.message || 'Upload gagal';

      toast(err.message || 'Upload gagal');
    }
  }
);

$('productImage').addEventListener(
  'input',
  () => {
    if (selectedImageFile) {
      selectedImageFile = null;
      $('productImageFile').value = '';

      $('imageUploadStatus').textContent =
        'Menggunakan URL gambar manual.';
    }

    setImagePreview(
      $('productImage').value.trim()
    );
  }
);

/* =========================================
   PRODUCT FORM
   ========================================= */

function fillProductForm(p = null) {
  resetImagePicker();

  editingId = p?.id || null;

  $('productFormTitle').textContent =
    p ? 'Edit produk' : 'Tambah produk';

  $('productId').value = p?.id || '';
  $('productName').value = p?.name || '';
  $('productSlug').value = p?.slug || '';
  $('productCategory').value = p?.category || '';
  $('productPrice').value = p?.price ?? '';
  $('productMarketplace').value = p?.marketplace || 'Shopee';
  $('productImage').value = p?.image_url || '';

  setImagePreview(p?.image_url || '');

  $('productUrl').value = p?.product_url || '';
  $('productVideo').value = p?.video_url || '';
  $('productDescription').value = p?.description || '';

  $('productFeatured').checked = !!p?.is_featured;
  $('productActive').checked = p ? p.is_active : true;

  $('productMessage').textContent = '';

  $('adminDashboard').classList.add('hidden');
  $('productForm').classList.remove('hidden');
}

$('addProduct').addEventListener(
  'click',
  () => fillProductForm()
);

$('backToList').addEventListener(
  'click',
  () => {
    $('productForm').classList.add('hidden');
    $('adminDashboard').classList.remove('hidden');
  }
);

/* AUTO GENERATE SLUG */
$('productName').addEventListener(
  'input',
  () => {
    if (!$('productId').value) {
      $('productSlug').value =
        $('productName')
          .value
          .toLowerCase()
          .trim()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
    }
  }
);

/* =========================================
   SAVE PRODUCT
   ========================================= */

$('productForm').addEventListener(
  'submit',
  async e => {
    e.preventDefault();

    const product_url =
      $('productUrl').value.trim();

    const video_url =
      $('productVideo').value.trim();

    if (!validHttpUrl(product_url)) {
      $('productMessage').textContent =
        'Link produk harus berupa URL http/https yang valid.';

      return;
    }

    if (video_url && !validHttpUrl(video_url)) {
      $('productMessage').textContent =
        'URL video tidak valid.';

      return;
    }

    $('saveProduct').disabled = true;
    $('saveProduct').textContent = 'Menyimpan...';

    try {
      const previousImageUrl =
        $('productImage').value.trim();

      const image_url = await uploadSelectedImage();

      if (image_url && !validHttpUrl(image_url)) {
        throw new Error('URL gambar tidak valid.');
      }

      const payload = {
        name: $('productName').value.trim(),

        slug: (
          $('productSlug').value.trim() ||
          $('productName').value.trim()
        )
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),

        category: $('productCategory').value.trim(),

        price: $('productPrice').value === ''
          ? null
          : Number($('productPrice').value),

        marketplace: $('productMarketplace').value,
        image_url: image_url || null,
        product_url,
        video_url: video_url || null,

        description:
          $('productDescription').value.trim() || null,

        is_featured: $('productFeatured').checked,
        is_active: $('productActive').checked
      };

      const result = editingId
        ? await db
            .from('products')
            .update(payload)
            .eq('id', editingId)
        : await db
            .from('products')
            .insert(payload);

      if (result.error) {
        throw result.error;
      }

      if (
        editingId &&
        previousImageUrl &&
        previousImageUrl !== image_url
      ) {
        const oldPath =
          storagePathFromUrl(previousImageUrl);

        if (oldPath) {
          await db
            .storage
            .from(STORAGE_BUCKET)
            .remove([oldPath]);
        }
      }

      toast(
        editingId
          ? 'Produk diperbarui'
          : 'Produk ditambahkan'
      );

      $('productForm').classList.add('hidden');
      $('adminDashboard').classList.remove('hidden');

      await loadAdminData();
      await loadProducts();

    } catch (err) {
      $('productMessage').textContent =
        err.message || 'Gagal menyimpan produk.';

    } finally {
      $('saveProduct').disabled = false;
      $('saveProduct').textContent = 'Simpan produk';
    }
  }
);

/* =========================================
   LOGOUT
   ========================================= */

$('logoutButton').addEventListener(
  'click',
  async () => {
    await db.auth.signOut();

    session = null;

    setAdminView(false);

    toast('Berhasil keluar');
  }
);

/* =========================================
   INITIALIZATION
   ========================================= */

if (db) {
  db.auth.onAuthStateChange(
    (_event, newSession) => {
      session = newSession;
    }
  );

  /*
   * Cek route lebih dulu.
   * Kalau sedang membuka detail produk,
   * aktifkan mode detail sebelum load katalog.
   */

  const isDetailPage =
    /^\/product\/[^/]+\/?$/.test(location.pathname);

  if (isDetailPage) {
    document.body.classList.add('product-detail-mode');
    $('productDetailView').classList.remove('hidden');
  }

  loadProducts();
  routeProductPage();

} else {
  const isDetailPage =
    /^\/product\/[^/]+\/?$/.test(location.pathname);

  if (isDetailPage) {
    document.body.classList.add('product-detail-mode');
    $('productDetailView').classList.remove('hidden');

    $('productDetailContent').innerHTML = `
      <div class="empty-state">
        <h2>Koneksi belum tersedia</h2>
        <p>Website belum terhubung ke Supabase.</p>
        <a class="button button-dark" href="/">
          Kembali ke katalog
        </a>
      </div>
    `;
  } else {
    showConfigWarning();
  }
}

if ($('year')) {
  $('year').textContent = new Date().getFullYear();
}

let previewObjectUrl = null;
let uploadedImagePath = null;

const PAGE_SIZE = 12;
let visibleProductCount = PAGE_SIZE;
let filteredProducts = [];
let currentDetailProduct = null;

const STORAGE_BUCKET = 'product-images';
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

/* HELPERS */
const money = (n) => {
  if (n === null || n === undefined || n === '') {
    return 'Cek harga';
  }

  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(n));
};

const escapeHTML = (s = '') => {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
};

const validHttpUrl = (value) => {
  try {
    const u = new URL(value);

    return ['http:', 'https:'].includes(u.protocol);
  } catch {
    return false;
  }
};

function toast(message) {
  const el = $('toast');

  if (!el) return;

  el.textContent = message;
  el.classList.add('show');

  setTimeout(() => {
    el.classList.remove('show');
  }, 2600);
}

function showConfigWarning() {
  $('productGrid').innerHTML = `
    <div class="loading-state">
      <strong>Website belum terhubung ke Supabase.</strong>
      <p>
        Isi SUPABASE_URL dan SUPABASE_ANON_KEY
        di file app.js, lalu jalankan schema.sql.
      </p>
    </div>
  `;

  $('catalogCount').textContent = 'Setup diperlukan';
}

/* =========================================
   PRODUCT DATA
   ========================================= */

async function loadProducts() {
  if (!db) {
    showConfigWarning();
    return;
  }

  const { data, error } = await db
    .from('products')
    .select(`
      id,
      name,
      slug,
      description,
      category,
      image_url,
      price,
      marketplace,
      product_url,
      video_url,
      is_featured,
      is_active,
      click_count,
      created_at
    `)
    .eq('is_active', true)
    .order('is_featured', {
      ascending: false
    })
    .order('created_at', {
      ascending: false
    });

  if (error) {
    $('productGrid').innerHTML = `
      <div class="loading-state">
        Gagal memuat katalog:
        ${escapeHTML(error.message)}
      </div>
    `;

    return;
  }

  products = data || [];

  renderCategories();
  renderProducts();
}

function renderCategories() {
  const categories = [
    ...new Set(
      products
        .map(p => p.category)
        .filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b));

  $('categoryFilters').innerHTML = `
    <button
      class="category-chip ${activeCategory === 'all' ? 'active' : ''}"
      data-category="all"
    >
      Semua
    </button>

    ${categories.map(c => `
      <button
        class="category-chip ${activeCategory === c ? 'active' : ''}"
        data-category="${escapeHTML(c)}"
      >
        ${escapeHTML(c)}
      </button>
    `).join('')}
  `;
}

/* =========================================
   PRODUCT SLUG AND URL
   ========================================= */

function productSlug(p) {
  return String(p.slug || p.name || 'produk')
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function productDetailUrl(p) {
  return `${location.origin}/product/${encodeURIComponent(productSlug(p))}`;
}

/* =========================================
   PRODUCT CARD
   ========================================= */

function productCard(p) {
  return `
    <article class="product-card">

      <a
        class="product-card-open"
        href="/product/${encodeURIComponent(productSlug(p))}"
        aria-label="Lihat detail ${escapeHTML(p.name)}"
      >

        <div class="product-image">

          ${
            p.image_url && validHttpUrl(p.image_url)
              ? `
                <img
                  src="${escapeHTML(p.image_url)}"
                  alt="${escapeHTML(p.name)}"
                  loading="lazy"
                  onerror="this.outerHTML='<div class=\\'image-placeholder\\'>M.</div>'"
                >
              `
              : `
                <div class="image-placeholder">M.</div>
              `
          }

          ${
            p.is_featured
              ? '<span class="product-badge">JIRO PICK</span>'
              : ''
          }

        </div>

        <div class="product-content">

          <div class="product-category">
            ${escapeHTML(p.category || 'Pilihan')}
          </div>

          <h3>${escapeHTML(p.name)}</h3>

          <p class="product-description">
            ${escapeHTML(
              p.description || 'Pilihan produk dari MASTERJIRO.'
            )}
          </p>

          <div class="product-meta">

            <strong class="product-price">
              ${money(p.price)}
            </strong>

            <span class="product-market">
              ${escapeHTML(p.marketplace || 'Marketplace')}
            </span>

          </div>

          <span class="product-link">
            Lihat detail <span>↗</span>
          </span>

        </div>

      </a>

    </article>
  `;
}

/* =========================================
   PRODUCT DETAIL PAGE
   ========================================= */

function renderProductDetail(p) {
  currentDetailProduct = p;

  document.body.classList.add('product-detail-mode');

  $('productDetailView').classList.remove('hidden');

  $('productDetailContent').innerHTML = `
    <div class="detail-layout">

      <div class="detail-image">

        ${
          p.image_url && validHttpUrl(p.image_url)
            ? `
              <img
                src="${escapeHTML(p.image_url)}"
                alt="${escapeHTML(p.name)}"
              >
            `
            : `
              <div class="image-placeholder">M.</div>
            `
        }

        ${
          p.is_featured
            ? '<span class="product-badge">JIRO PICK</span>'
            : ''
        }

      </div>

      <div class="detail-info">

        <div class="eyebrow">
          MASTERJIRO PICKS ·
          ${escapeHTML(p.category || 'PILIHAN')}
        </div>

        <h1>${escapeHTML(p.name)}</h1>

        <div class="detail-meta">

          <strong>${money(p.price)}</strong>

          <span>
            ${escapeHTML(p.marketplace || 'Marketplace')}
          </span>

        </div>

        <p class="detail-description">
          ${escapeHTML(
            p.description || 'Pilihan produk dari MASTERJIRO.'
          )}
        </p>

        <a
          class="button button-dark detail-buy"
          href="${validHttpUrl(p.product_url) ? escapeHTML(p.product_url) : '#'}"
          target="_blank"
          rel="sponsored nofollow noopener"
          data-product-id="${p.id}"
        >
          Lihat di
          ${escapeHTML(p.marketplace || 'Marketplace')}
          ↗
        </a>

        ${
          p.video_url && validHttpUrl(p.video_url)
            ? `
              <a
                class="detail-video"
                href="${escapeHTML(p.video_url)}"
                target="_blank"
                rel="noopener"
              >
                Tonton pembahasan video ↗
              </a>
            `
            : ''
        }

        <button
          class="detail-share"
          id="copyProductLink"
          type="button"
        >
          Salin link halaman produk
        </button>

        <p class="affiliate-note">
          Tautan ini dapat berupa tautan afiliasi.
          MASTERJIRO mungkin menerima komisi jika kamu
          membeli melalui tautan tersebut, tanpa biaya
          tambahan bagimu.
        </p>

      </div>

    </div>
  `;

  $('copyProductLink').addEventListener(
    'click',
    async () => {
      try {
        await navigator.clipboard.writeText(
          productDetailUrl(p)
        );

        toast('Link produk berhasil disalin');
      } catch {
        toast(
          'Gagal menyalin. Salin URL dari address bar.'
        );
      }
    }
  );

  window.scrollTo({
    top: 0,
    behavior: 'instant'
  });
}

function showCatalog() {
  document.body.classList.remove('product-detail-mode');

  $('productDetailView').classList.add('hidden');

  currentDetailProduct = null;
}

/* =========================================
   PRODUCT ROUTING
   ========================================= */

async function routeProductPage() {
  const match = location.pathname.match(
    /^\/product\/([^/]+)\/?$/
  );

  if (!match) return;

  const slug = decodeURIComponent(match[1]);

  if (!db) {
    $('productDetailView').classList.remove('hidden');

    $('productDetailContent').innerHTML = `
      <p class="loading-state">
        Website belum terhubung ke Supabase.
      </p>
    `;

    document.body.classList.add('product-detail-mode');

    return;
  }

  const { data, error } = await db
    .from('products')
    .select(`
      id,
      name,
      slug,
      description,
      category,
      image_url,
      price,
      marketplace,
      product_url,
      video_url,
      is_featured,
      is_active,
      click_count,
      created_at
    `)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !data) {
    $('productDetailView').classList.remove('hidden');

    $('productDetailContent').innerHTML = `
      <div class="empty-state">
        <h2>Produk tidak ditemukan</h2>

        <p>
          Link mungkin salah atau produk sudah tidak tersedia.
        </p>

        <a class="button button-dark" href="/">
          Kembali ke katalog
        </a>
      </div>
    `;

    document.body.classList.add('product-detail-mode');

    return;
  }

  renderProductDetail(data);

  document.title = `${data.name} — MASTERJIRO PICKS`;

  const desc = (
    data.description || 'Pilihan produk dari MASTERJIRO.'
  ).slice(0, 155);

  document
    .querySelector('meta[name=description]')
    ?.setAttribute('content', desc);
}

/* =========================================
   LOAD MORE
   ========================================= */

function updateLoadMore() {
  const button = $('loadMoreProducts');

  if (!button) return;

  const remaining =
    filteredProducts.length - visibleProductCount;

  button.classList.toggle(
    'hidden',
    remaining <= 0
  );

  button.textContent = remaining > 0
    ? `Muat lebih banyak (${remaining} lagi)`
    : 'Semua produk ditampilkan';
}

function renderProducts() {
  const query = $('searchInput')
    .value
    .trim()
    .toLowerCase();

  let list = products.filter(p => {
    const categoryMatch =
      activeCategory === 'all' ||
      p.category === activeCategory;

    const searchMatch = [
      p.name,
      p.description,
      p.category,
      p.marketplace
    ]
      .join(' ')
      .toLowerCase()
      .includes(query);

    return categoryMatch && searchMatch;
  });

  const sort = $('sortSelect').value;

  if (sort === 'newest') {
    list.sort(
      (a, b) =>
        new Date(b.created_at) -
        new Date(a.created_at)
    );
  }

  if (sort === 'price-low') {
    list.sort(
      (a, b) =>
        (a.price ?? Infinity) -
        (b.price ?? Infinity)
    );
  }

  if (sort === 'price-high') {
    list.sort(
      (a, b) =>
        (b.price ?? -Infinity) -
        (a.price ?? -Infinity)
    );
  }

  if (sort === 'featured') {
    list.sort(
      (a, b) =>
        Number(b.is_featured) -
        Number(a.is_featured)
    );
  }

  filteredProducts = list;

  visibleProductCount = PAGE_SIZE;

  $('catalogCount').textContent =
    `${list.length} produk tersedia`;

  $('productGrid').classList.toggle(
    'hidden',
    !list.length
  );

  $('emptyState').classList.toggle(
    'hidden',
    !!list.length
  );

  $('productGrid').innerHTML = list
    .slice(0, visibleProductCount)
    .map(productCard)
    .join('');

  updateLoadMore();
}

function loadMoreProducts() {
  visibleProductCount = Math.min(
    visibleProductCount + PAGE_SIZE,
    filteredProducts.length
  );

  $('productGrid').innerHTML = filteredProducts
    .slice(0, visibleProductCount)
    .map(productCard)
    .join('');

  updateLoadMore();
}

/* =========================================
   CATALOG EVENTS
   ========================================= */

$('loadMoreProducts').addEventListener(
  'click',
  loadMoreProducts
);

$('categoryFilters').addEventListener(
  'click',
  e => {
    const b = e.target.closest('[data-category]');

    if (!b) return;

    activeCategory = b.dataset.category;

    renderCategories();
    renderProducts();
  }
);

$('searchInput').addEventListener(
  'input',
  renderProducts
);

$('sortSelect').addEventListener(
  'change',
  renderProducts
);

$('resetFilters').addEventListener(
  'click',
  () => {
    $('searchInput').value = '';

    activeCategory = 'all';

    renderCategories();
    renderProducts();
  }
);

/* =========================================
   CLICK TRACKING
   ========================================= */

$('productGrid').addEventListener(
  'click',
  async e => {
    const a = e.target.closest('[data-product-id]');

    if (!a) return;

    const id = a.dataset.productId;

    if (db) {
      try {
        await db.rpc(
          'track_product_click',
          {
            p_product_id: id
          }
        );
      } catch (err) {
        console.warn(
          'Click tracking failed',
          err
        );
      }
    }
  }
);

$('productDetailContent').addEventListener(
  'click',
  async e => {
    const a = e.target.closest('[data-product-id]');

    if (!a) return;

    const id = a.dataset.productId;

    if (db) {
      try {
        await db.rpc(
          'track_product_click',
          {
            p_product_id: id
          }
        );
      } catch (err) {
        console.warn(
          'Click tracking failed',
          err
        );
      }
    }
  }
);

/* =========================================
   ADMIN MODAL
   ========================================= */

function openAdmin() {
  $('adminModal').classList.remove('hidden');

  document.body.style.overflow = 'hidden';

  if (db) {
    checkSession();
  } else {
    $('adminLogin').classList.remove('hidden');

    $('adminLogin').innerHTML = `
      <p>
        Konfigurasi Supabase belum diisi.
        Isi URL dan anon key di app.js terlebih dahulu.
      </p>
    `;
  }
}

function closeAdmin() {
  $('adminModal').classList.add('hidden');

  document.body.style.overflow = '';
}

$('adminOpen').addEventListener(
  'click',
  openAdmin
);

$('adminClose').addEventListener(
  'click',
  closeAdmin
);

$('adminModal').addEventListener(
  'click',
  e => {
    if (e.target === $('adminModal')) {
      closeAdmin();
    }
  }
);

/* =========================================
   AUTHENTICATION
   ========================================= */

async function checkSession() {
  const { data } = await db.auth.getSession();

  session = data.session;

  setAdminView(!!session);

  if (session) {
    loadAdminData();
  }
}

function setAdminView(logged) {
  $('adminLogin').classList.toggle(
    'hidden',
    logged
  );

  $('adminDashboard').classList.toggle(
    'hidden',
    !logged
  );

  $('productForm').classList.add('hidden');
}

$('loginForm').addEventListener(
  'submit',
  async e => {
    e.preventDefault();

    $('loginMessage').textContent =
      'Memeriksa akun...';

    const { data, error } =
      await db.auth.signInWithPassword({
        email: $('loginEmail').value.trim(),
        password: $('loginPassword').value
      });

    if (error) {
      $('loginMessage').textContent =
        error.message;

      return;
    }

    session = data.session;

    setAdminView(true);

    loadAdminData();
  }
);

/* =========================================
   ADMIN DATA
   ========================================= */

async function loadAdminData() {
  if (!session) return;

  const { data, error } = await db
    .from('products')
    .select('*')
    .order('created_at', {
      ascending: false
    });

  if (error) {
    toast('Gagal memuat data admin');

    return;
  }

  const all = data || [];

  $('statProducts').textContent =
    all.filter(p => p.is_active).length;

  $('statClicks').textContent =
    all.reduce(
      (n, p) => n + Number(p.click_count || 0),
      0
    ).toLocaleString('id-ID');

  $('adminProductList').innerHTML = all.length
    ? all.map(p => `
        <div class="admin-row">

          <div class="admin-row-main">

            <strong>
              ${escapeHTML(p.name)}
            </strong>

            <small>
              ${escapeHTML(p.category || 'Tanpa kategori')}
              ·
              ${p.is_active ? 'Aktif' : 'Disembunyikan'}
              ·
              ${Number(p.click_count || 0)} klik
            </small>

          </div>

          <div class="admin-row-actions">

            <button
              class="small-button"
              data-edit="${p.id}"
            >
              Edit
            </button>

            <button
              class="small-button danger"
              data-delete="${p.id}"
            >
              Hapus
            </button>

          </div>

        </div>
      `).join('')
    : `
      <p class="form-message">
        Belum ada produk. Tambahkan produk pertama.
      </p>
    `;
}

/* =========================================
   ADMIN EDIT / DELETE
   ========================================= */

$('adminProductList').addEventListener(
  'click',
  async e => {
    const edit = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-delete]');

    if (edit) {
      const p = products.find(
        x => x.id === edit.dataset.edit
      );

      let record = p;

      if (!record) {
        const { data } = await db
          .from('products')
          .select('*')
          .eq('id', edit.dataset.edit)
          .single();

        record = data;
      }

      if (record) {
        fillProductForm(record);
      }

      return;
    }

    if (del) {
      if (!confirm('Hapus produk ini?')) return;

      const { error } = await db
        .from('products')
        .delete()
        .eq('id', del.dataset.delete);

      if (error) {
        toast(error.message);

        return;
      }

      toast('Produk dihapus');

      await loadAdminData();
      await loadProducts();
    }
  }
);

/* =========================================
   IMAGE UPLOAD
   ========================================= */

function setImagePreview(url = '') {
  const img = $('productImagePreview');
  const placeholder = $('productImagePlaceholder');

  if (
    url &&
    (
      validHttpUrl(url) ||
      url.startsWith('blob:')
    )
  ) {
    img.src = url;

    img.classList.remove('hidden');
    placeholder.classList.add('hidden');
  } else {
    img.removeAttribute('src');

    img.classList.add('hidden');
    placeholder.classList.remove('hidden');
  }
}

function resetImagePicker() {
  selectedImageFile = null;
  uploadedImagePath = null;

  $('productImageFile').value = '';

  $('imageUploadStatus').textContent =
    'Pilih gambar dari galeri HP. Maksimal 5 MB.';

  $('uploadImageButton').disabled = false;

  $('uploadImageButton').textContent =
    'Upload ke Supabase';

  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);

    previewObjectUrl = null;
  }
}

function imageExtension(file) {
  const map = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
  };

  return map[file.type] || null;
}

function storagePathFromUrl(url) {
  if (!url || !validHttpUrl(url)) {
    return null;
  }

  try {
    const parsed = new URL(url);

    const marker =
      `/storage/v1/object/public/${STORAGE_BUCKET}/`;

    const index = parsed.pathname.indexOf(marker);

    return index >= 0
      ? decodeURIComponent(
          parsed.pathname.slice(
            index + marker.length
          )
        )
      : null;
  } catch {
    return null;
  }
}

async function uploadSelectedImage() {
  if (!selectedImageFile) {
    return $('productImage').value.trim() || null;
  }

  if (!db || !session) {
    throw new Error(
      'Login admin diperlukan untuk upload gambar.'
    );
  }

  const ext = imageExtension(selectedImageFile);

  if (!ext) {
    throw new Error(
      'Format gambar harus JPG, PNG, WEBP, atau GIF.'
    );
  }

  const path =
    `products/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  $('imageUploadStatus').textContent =
    'Mengunggah gambar...';

  $('uploadImageButton').disabled = true;

  const { error } = await db
    .storage
    .from(STORAGE_BUCKET)
    .upload(
      path,
      selectedImageFile,
      {
        cacheControl: '3600',
        upsert: false,
        contentType: selectedImageFile.type
      }
    );

  $('uploadImageButton').disabled = false;

  if (error) {
    $('imageUploadStatus').textContent =
      'Upload gagal.';

    throw error;
  }

  const { data } = db
    .storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(path);

  uploadedImagePath = path;

  $('productImage').value = data.publicUrl;

  selectedImageFile = null;

  $('productImageFile').value = '';

  $('imageUploadStatus').textContent =
    'Gambar berhasil diupload.';

  toast('Foto berhasil diupload');

  return data.publicUrl;
}

/* =========================================
   IMAGE INPUT EVENTS
   ========================================= */

$('productImageFile').addEventListener(
  'change',
  e => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!imageExtension(file)) {
      toast(
        'Format harus JPG, PNG, WEBP, atau GIF'
      );

      e.target.value = '';

      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      toast('Ukuran gambar maksimal 5 MB');

      e.target.value = '';

      return;
    }

    selectedImageFile = file;

    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
    }

    previewObjectUrl = URL.createObjectURL(file);

    setImagePreview(previewObjectUrl);

    $('imageUploadStatus').textContent =
      `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB · siap diupload`;
  }
);

$('uploadImageButton').addEventListener(
  'click',
  async () => {
    if (!selectedImageFile) {
      toast(
        'Pilih foto dari galeri terlebih dahulu'
      );

      return;
    }

    try {
      await uploadSelectedImage();
    } catch (err) {
      $('imageUploadStatus').textContent =
        err.message || 'Upload gagal';

      toast(err.message || 'Upload gagal');
    }
  }
);

$('productImage').addEventListener(
  'input',
  () => {
    if (selectedImageFile) {
      selectedImageFile = null;

      $('productImageFile').value = '';

      $('imageUploadStatus').textContent =
        'Menggunakan URL gambar manual.';
    }

    setImagePreview(
      $('productImage').value.trim()
    );
  }
);

/* =========================================
   PRODUCT FORM
   ========================================= */

function fillProductForm(p = null) {
  resetImagePicker();

  editingId = p?.id || null;

  $('productFormTitle').textContent =
    p ? 'Edit produk' : 'Tambah produk';

  $('productId').value = p?.id || '';

  $('productName').value = p?.name || '';

  $('productSlug').value = p?.slug || '';

  $('productCategory').value =
    p?.category || '';

  $('productPrice').value =
    p?.price ?? '';

  $('productMarketplace').value =
    p?.marketplace || 'Shopee';

  $('productImage').value =
    p?.image_url || '';

  setImagePreview(p?.image_url || '');

  $('productUrl').value =
    p?.product_url || '';

  $('productVideo').value =
    p?.video_url || '';

  $('productDescription').value =
    p?.description || '';

  $('productFeatured').checked =
    !!p?.is_featured;

  $('productActive').checked =
    p ? p.is_active : true;

  $('productMessage').textContent = '';

  $('adminDashboard').classList.add('hidden');

  $('productForm').classList.remove('hidden');
}

$('addProduct').addEventListener(
  'click',
  () => fillProductForm()
);

$('backToList').addEventListener(
  'click',
  () => {
    $('productForm').classList.add('hidden');

    $('adminDashboard').classList.remove('hidden');
  }
);

/* AUTO GENERATE SLUG */
$('productName').addEventListener(
  'input',
  () => {
    if (!$('productId').value) {
      $('productSlug').value =
        $('productName')
          .value
          .toLowerCase()
          .trim()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
    }
  }
);

/* =========================================
   SAVE PRODUCT
   ========================================= */

$('productForm').addEventListener(
  'submit',
  async e => {
    e.preventDefault();

    const product_url =
      $('productUrl').value.trim();

    const video_url =
      $('productVideo').value.trim();

    if (!validHttpUrl(product_url)) {
      $('productMessage').textContent =
        'Link produk harus berupa URL http/https yang valid.';

      return;
    }

    if (
      video_url &&
      !validHttpUrl(video_url)
    ) {
      $('productMessage').textContent =
        'URL video tidak valid.';

      return;
    }

    $('saveProduct').disabled = true;

    $('saveProduct').textContent =
      'Menyimpan...';

    try {
      const previousImageUrl =
        $('productImage').value.trim();

      const image_url =
        await uploadSelectedImage();

      if (
        image_url &&
        !validHttpUrl(image_url)
      ) {
        throw new Error(
          'URL gambar tidak valid.'
        );
      }

      const payload = {
        name: $('productName').value.trim(),

        slug: (
          $('productSlug').value.trim() ||
          $('productName').value.trim()
        )
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),

        category:
          $('productCategory').value.trim(),

        price:
          $('productPrice').value === ''
            ? null
            : Number($('productPrice').value),

        marketplace:
          $('productMarketplace').value,

        image_url: image_url || null,

        product_url,

        video_url: video_url || null,

        description:
          $('productDescription').value.trim() || null,

        is_featured:
          $('productFeatured').checked,

        is_active:
          $('productActive').checked
      };

      const result = editingId
        ? await db
            .from('products')
            .update(payload)
            .eq('id', editingId)
        : await db
            .from('products')
            .insert(payload);

      if (result.error) {
        throw result.error;
      }

      if (
        editingId &&
        previousImageUrl &&
        previousImageUrl !== image_url
      ) {
        const oldPath =
          storagePathFromUrl(previousImageUrl);

        if (oldPath) {
          await db
            .storage
            .from(STORAGE_BUCKET)
            .remove([oldPath]);
        }
      }

      toast(
        editingId
          ? 'Produk diperbarui'
          : 'Produk ditambahkan'
      );

      $('productForm').classList.add('hidden');

      $('adminDashboard').classList.remove('hidden');

      await loadAdminData();

      await loadProducts();

    } catch (err) {
      $('productMessage').textContent =
        err.message || 'Gagal menyimpan produk.';

    } finally {
      $('saveProduct').disabled = false;

      $('saveProduct').textContent =
        'Simpan produk';
    }
  }
);

/* =========================================
   LOGOUT
   ========================================= */

$('logoutButton').addEventListener(
  'click',
  async () => {
    await db.auth.signOut();

    session = null;

    setAdminView(false);

    toast('Berhasil keluar');
  }
);

/* =========================================
   INITIALIZATION
   ========================================= */

if (db) {
  db.auth.onAuthStateChange(
    (_event, newSession) => {
      session = newSession;
    }
  );

  loadProducts();

  routeProductPage();

} else {
  showConfigWarning();
}

$('year').textContent =
  new Date().getFullYear();

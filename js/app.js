/**
 * Hand of Art — Static Handmade Catalog App (ES6+ Vanilla JS)
 * Supports 3 languages: LA (default) / TH / EN with localStorage persistence.
 * All data lives in ./data/i18n.json, ./data/products.json, and ./data/promotions.json
 * so it can be shared cleanly with a future Dart / Flutter mobile app.
 */

const LANG_STORAGE_KEY = 'hoa_lang';
const SUPPORTED_LANGS = ['lo', 'th', 'en'];

const state = {
  lang: 'lo',
  i18n: null,
  shop: null,
  categories: [],
  products: [],
  promotions: [],
  hasActivePromotion: false,
  selectedCategory: 'all',
  activeProduct: null,
  activeImageIndex: 0,
  lastRoute: 'home',
};

const els = {
  main: document.getElementById('appMain'),
  menuToggle: document.getElementById('menuToggle'),
  mobileNav: document.getElementById('mobileNav'),
  footerTagline: document.getElementById('footerTagline'),
  footerSocial: document.getElementById('footerSocial'),
  currentYear: document.getElementById('currentYear'),
  modal: document.getElementById('productModal'),
  modalBody: document.getElementById('modalBody'),
  modalCloseBtn: document.getElementById('modalCloseBtn'),
  waModal: document.getElementById('whatsappModal'),
  waModalBody: document.getElementById('waModalBody'),
  waCloseBtn: document.getElementById('waCloseBtn'),
  promoEmptyModal: document.getElementById('promoEmptyModal'),
  promoEmptyBody: document.getElementById('promoEmptyBody'),
  promoEmptyCloseBtn: document.getElementById('promoEmptyCloseBtn'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
let carouselTimer = null;
let carouselIndex = 0;
let carouselSlidesCount = 0;
const CAROUSEL_INTERVAL_MS = 5000;

/* ==========================================================================
   i18n Helpers
   ========================================================================== */
function getInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && SUPPORTED_LANGS.includes(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'lo'; // Default to Lao
}

function setLang(nextLang) {
  if (!SUPPORTED_LANGS.includes(nextLang)) return;
  state.lang = nextLang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, nextLang);
  } catch {
    // Ignore storage access errors
  }

  applyStaticTranslations();
  renderFooterInfo();
  handleRouteChange({ preserveScroll: true });

  if (!els.modal.hidden && state.activeProduct) {
    renderModalContent();
  }
  if (!els.waModal.hidden) {
    renderWhatsAppModalContent();
  }
  if (!els.promoEmptyModal.hidden) {
    renderPromoEmptyModalContent();
  }
}

function t(keyPath, fallback = '') {
  const dict = state.i18n?.[state.lang] || state.i18n?.lo || {};
  const value = keyPath.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), dict);
  return value !== undefined ? value : fallback;
}

function loc(field) {
  if (field === null || field === undefined) return '';
  if (typeof field === 'string') return field;
  if (Array.isArray(field)) return field;
  if (typeof field === 'object') {
    return field[state.lang] ?? field.lo ?? field.th ?? field.en ?? '';
  }
  return String(field);
}

function applyStaticTranslations() {
  document.documentElement.lang = state.lang;
  document.title = t('pageTitle', 'Hand of Art');

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const text = t(node.dataset.i18n);
    if (text) node.textContent = text;
  });

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    const isActive = btn.dataset.lang === state.lang;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });

  els.menuToggle.setAttribute('aria-label', t('nav.openMenu', 'Menu'));
  els.modalCloseBtn.setAttribute('aria-label', t('product.closeModal', 'Close'));
  els.waCloseBtn.setAttribute('aria-label', t('whatsappModal.close', 'Close'));
  els.promoEmptyCloseBtn.setAttribute('aria-label', t('promotions.emptyModal.close', 'Close'));
}

/* ==========================================================================
   Utilities
   ========================================================================== */
function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatPrice(amount) {
  if (Number(amount) === 0) {
    return t('home.askPrice', 'Ask price');
  }
  const symbol = state.shop?.currencySymbol || '₭';
  return `${symbol}${Number(amount).toLocaleString('en-US')}`;
}

function getCategoryName(categoryId) {
  const found = state.categories.find((c) => c.id === categoryId);
  return found ? loc(found.name) : categoryId;
}

function showToast(message) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2400);
}

async function copyText(text, successMsg) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(successMsg);
  } catch {
    showToast(t('toast.copyFail', 'Copy failed'));
  }
}

function getWhatsAppUrl() {
  const digits = String(state.shop?.socialLinks?.whatsappNumber || '').replace(/[^\d]/g, '');
  return digits ? `https://wa.me/${digits}` : '#';
}

/* ==========================================================================
   Data Fetching
   ========================================================================== */
async function loadData() {
  const [i18nRes, productsRes, promotionsRes] = await Promise.all([
    fetch('./data/i18n.json', { cache: 'no-store' }),
    fetch('./data/products.json', { cache: 'no-store' }),
    fetch('./data/promotions.json', { cache: 'no-store' }),
  ]);

  if (!i18nRes.ok || !productsRes.ok || !promotionsRes.ok) {
    throw new Error('Failed to load catalog JSON files');
  }

  state.i18n = await i18nRes.json();
  const productsData = await productsRes.json();
  const promotionsData = await promotionsRes.json();

  state.shop = productsData.shop;
  state.categories = productsData.categories || [];
  state.products = productsData.products || [];
  const activePromos = (promotionsData.promotions || []).filter((p) => p.isActive !== false);
  const flag = promotionsData.hasActivePromotion;
  state.hasActivePromotion = flag !== false && activePromos.length > 0;
  state.promotions = state.hasActivePromotion ? activePromos : [];
}

/* ==========================================================================
   Shared Components
   ========================================================================== */
function whatsappIconSvg(size = 16) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true">
    <path d="M20.5 3.5A11.8 11.8 0 0 0 12.1 0C5.6 0 .3 5.3.3 11.8c0 2.1.5 4.1 1.6 5.9L0 24l6.5-1.7a11.8 11.8 0 0 0 5.6 1.4h.1c6.5 0 11.8-5.3 11.8-11.8 0-3.2-1.2-6.1-3.5-8.4Zm-8.4 18.2h-.1a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.8 1 1-3.7-.2-.4a9.8 9.8 0 0 1-1.5-5.2c0-5.4 4.4-9.8 9.8-9.8 2.6 0 5.1 1 6.9 2.9a9.8 9.8 0 0 1 2.9 6.9c0 5.4-4.4 9.9-9.6 9.9Zm5.4-7.4c-.3-.2-1.8-.9-2-.9-.3-.1-.5-.2-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5.3-.5c.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1 2.9 1.2 3.1c.1.2 2.1 3.2 5 4.5.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4-.1-.1-.3-.2-.6-.4Z"/>
  </svg>`;
}

function renderProductCard(product) {
  const firstImage = product.images?.[0] || './images/brand-banner.jpg';
  const photoCount = product.images?.length || 1;
  const hasSale = product.isSale && product.originalPrice && product.originalPrice > product.price;
  const name = loc(product.name);
  const saleLabel = loc(product.saleLabel);

  return `
    <button type="button" class="product-card" data-product-id="${escapeHtml(product.id)}" aria-label="${escapeHtml(name)}">
      <div class="product-thumb">
        <img src="${escapeHtml(firstImage)}" alt="${escapeHtml(name)}" loading="lazy" />
        ${hasSale && saleLabel ? `<span class="badge badge-sale">${escapeHtml(saleLabel)}</span>` : ''}
        ${!product.inStock ? `<span class="badge badge-soldout">${escapeHtml(t('product.madeToOrder'))}</span>` : ''}
        ${photoCount > 1 ? `<span class="badge-photo-count">${photoCount} ${escapeHtml(t('product.photos'))}</span>` : ''}
      </div>
      <div class="product-info">
        <span class="product-category">${escapeHtml(getCategoryName(product.category))}</span>
        <h3 class="product-name">${escapeHtml(name)}</h3>
        <div class="product-price-row">
          <span class="price-current ${hasSale ? 'sale' : ''}">${formatPrice(product.price)}</span>
          ${hasSale ? `<span class="price-original">${formatPrice(product.originalPrice)}</span>` : ''}
        </div>
      </div>
    </button>
  `;
}

function renderFooterInfo() {
  const year = new Date().getFullYear();
  if (els.currentYear) els.currentYear.textContent = year;
  const copyrightEl = document.getElementById('footerCopyright');
  if (copyrightEl) {
    copyrightEl.textContent = `© ${year} ${t('footer.copyright', 'Hand of Art')}`;
  }
  if (state.shop?.tagline) {
    els.footerTagline.textContent = loc(state.shop.tagline);
  }
  const social = state.shop?.socialLinks;
  if (!social) return;

  const items = [];
  if (social.whatsappPhone || social.whatsappNumber) {
    items.push(`<button type="button" data-open-whatsapp>${escapeHtml(t('footer.whatsapp', 'WhatsApp'))}</button>`);
  }
  if (social.facebook) {
    items.push(`<a href="${escapeHtml(social.facebook)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('footer.facebook', 'Facebook'))}</a>`);
  }
  if (social.instagram) {
    items.push(`<a href="${escapeHtml(social.instagram)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('footer.instagram', 'Instagram'))}</a>`);
  }
  els.footerSocial.innerHTML = items.join('');
}

/* ==========================================================================
   Views
   ========================================================================== */
function stopCarousel() {
  if (carouselTimer) {
    clearInterval(carouselTimer);
    carouselTimer = null;
  }
}

function setCarouselSlide(nextIndex) {
  if (carouselSlidesCount <= 1) return;
  carouselIndex = (nextIndex + carouselSlidesCount) % carouselSlidesCount;

  document.querySelectorAll('.carousel-slide').forEach((slide, idx) => {
    const active = idx === carouselIndex;
    slide.classList.toggle('active', active);
    slide.setAttribute('aria-hidden', String(!active));
  });
  document.querySelectorAll('.carousel-dot').forEach((dot, idx) => {
    const active = idx === carouselIndex;
    dot.classList.toggle('active', active);
    dot.setAttribute('aria-selected', String(active));
  });
}

function startCarousel() {
  stopCarousel();
  if (carouselSlidesCount <= 1) return;
  carouselTimer = setInterval(() => {
    setCarouselSlide(carouselIndex + 1);
  }, CAROUSEL_INTERVAL_MS);
}

function initHomeCarousel() {
  const wrapper = document.getElementById('homeCarousel');
  if (!wrapper) {
    stopCarousel();
    return;
  }
  carouselIndex = 0;
  carouselSlidesCount = wrapper.querySelectorAll('.carousel-slide').length;
  startCarousel();

  wrapper.addEventListener('mouseenter', stopCarousel);
  wrapper.addEventListener('mouseleave', startCarousel);
}

function getSlideshowItems() {
  const featured = state.products.filter((p) => p.featured);
  const pool = featured.length ? featured : state.products;
  return pool.slice(0, 6).map((p) => ({
    productId: p.id,
    image: p.images?.[0] || './images/brand-banner.jpg',
    title: loc(p.name),
  }));
}

function renderHome() {
  const saleProducts = state.products.filter((p) => p.isSale);
  const featuredProducts = state.products.filter((p) => p.featured).slice(0, 6);
  const topPromo = state.promotions[0];
  const brandImg = state.shop?.brandImage || './images/brand-banner.jpg';
  const fbUrl = state.shop?.socialLinks?.facebook || '#about';
  const slides = getSlideshowItems();

  els.main.innerHTML = `
    <div class="container view-enter">
      <!-- Hero Banner -->
      <section class="hero" aria-label="Hand of Art">
        <div>
          <span class="hero-eyebrow">${escapeHtml(t('hero.eyebrow'))}</span>
          <h1 class="hero-title">${escapeHtml(t('hero.titlePrefix'))} <span>Hand of Art</span></h1>
          <p class="hero-desc">${escapeHtml(loc(state.shop?.description))}</p>
          <div class="hero-actions">
            <a href="#catalog" class="btn btn-primary">${escapeHtml(t('hero.ctaCatalog'))}</a>
            <a href="#promotions" class="btn btn-secondary">${escapeHtml(t('hero.ctaPromo'))}</a>
            ${fbUrl !== '#about' ? `<a href="${escapeHtml(fbUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">${escapeHtml(t('hero.ctaFacebook'))}</a>` : ''}
          </div>
        </div>
        <div class="hero-media">
          <a href="${escapeHtml(fbUrl)}" target="_blank" rel="noopener noreferrer" class="brand-link-card" aria-label="${escapeHtml(t('hero.ctaFacebook'))}">
            <img src="${escapeHtml(brandImg)}" alt="Hand of Art — Handmade and art" />
            <span class="brand-link-hint">${escapeHtml(t('hero.bannerHint'))}</span>
          </a>
        </div>
      </section>

      <!-- Real Product Slideshow (Auto-slide every 5s) -->
      ${slides.length ? `
        <section class="section" aria-labelledby="slider-heading">
          <div class="section-header">
            <div>
              <span class="section-kicker">${escapeHtml(t('home.sliderKicker'))}</span>
              <h2 class="section-title" id="slider-heading">${escapeHtml(t('home.sliderTitle'))}</h2>
            </div>
            <a href="#catalog" class="section-link">${escapeHtml(t('home.viewAll'))}</a>
          </div>

          <div class="showcase-carousel" id="homeCarousel">
            <div class="carousel-stage">
              ${slides.map((s, idx) => `
                <button
                  type="button"
                  class="carousel-slide ${idx === 0 ? 'active' : ''}"
                  data-product-id="${escapeHtml(s.productId)}"
                  aria-hidden="${idx !== 0}"
                  aria-label="${escapeHtml(s.title)}"
                >
                  <img src="${escapeHtml(s.image)}" alt="${escapeHtml(s.title)}" />
                  <div class="carousel-caption">
                    <p class="carousel-caption-title">${escapeHtml(s.title)}</p>
                    <span class="carousel-caption-hint">${escapeHtml(t('home.sliderHint'))}</span>
                  </div>
                </button>
              `).join('')}

              ${slides.length > 1 ? `
                <button type="button" class="carousel-arrow prev" data-carousel-step="-1" aria-label="${escapeHtml(t('product.prevImage'))}">‹</button>
                <button type="button" class="carousel-arrow next" data-carousel-step="1" aria-label="${escapeHtml(t('product.nextImage'))}">›</button>
              ` : ''}
            </div>

            ${slides.length > 1 ? `
              <div class="carousel-dots" role="tablist" aria-label="Slide indicators">
                ${slides.map((s, idx) => `
                  <button
                    type="button"
                    role="tab"
                    class="carousel-dot ${idx === 0 ? 'active' : ''}"
                    data-carousel-dot="${idx}"
                    aria-selected="${idx === 0}"
                    aria-label="${escapeHtml(s.title)}"
                  ></button>
                `).join('')}
              </div>
            ` : ''}
          </div>
        </section>
      ` : ''}

      <!-- Sale / Promotion Section -->
      ${saleProducts.length ? `
        <section class="section" aria-labelledby="sale-heading">
          <div class="section-header">
            <div>
              <span class="section-kicker">${escapeHtml(t('home.saleKicker'))}</span>
              <h2 class="section-title" id="sale-heading">${escapeHtml(t('home.saleTitle'))}</h2>
            </div>
            <a href="#catalog?category=sale" class="section-link">${escapeHtml(t('home.viewAll'))}</a>
          </div>
          <div class="product-grid">
            ${saleProducts.map(renderProductCard).join('')}
          </div>
        </section>
      ` : ''}

      <!-- Featured Section -->
      <section class="section" aria-labelledby="featured-heading">
        <div class="section-header">
          <div>
            <span class="section-kicker matcha">${escapeHtml(t('home.featuredKicker'))}</span>
            <h2 class="section-title" id="featured-heading">${escapeHtml(t('home.featuredTitle'))}</h2>
          </div>
          <a href="#catalog" class="section-link">${escapeHtml(t('home.goGallery'))}</a>
        </div>
        <div class="product-grid">
          ${featuredProducts.map(renderProductCard).join('')}
        </div>
      </section>

      <!-- Promo Teaser Strip -->
      ${topPromo ? `
        <section class="mini-promo-banner" aria-label="Featured promotion">
          <div>
            <span class="section-kicker" style="margin-bottom:2px;">${escapeHtml(loc(topPromo.badge))}</span>
            <h3 style="margin:0; font-size:18px; font-weight:600;">${escapeHtml(loc(topPromo.title))}</h3>
            <p style="margin:4px 0 0; color:var(--text-muted); font-size:14px;">${escapeHtml(loc(topPromo.subtitle))}</p>
          </div>
          <a href="#promotions" class="btn btn-matcha btn-sm">${escapeHtml(t('home.seeAllPromos'))}</a>
        </section>
      ` : ''}
    </div>
  `;

  initHomeCarousel();
}

function getFilteredProducts() {
  if (state.selectedCategory === 'all') return state.products;
  if (state.selectedCategory === 'sale') return state.products.filter((p) => p.isSale);
  return state.products.filter((p) => p.category === state.selectedCategory);
}

function renderCatalog() {
  const filtered = getFilteredProducts();

  els.main.innerHTML = `
    <div class="container view-enter">
      <div class="page-hero">
        <span class="section-kicker matcha">${escapeHtml(t('catalog.kicker'))}</span>
        <h1 class="section-title">${escapeHtml(t('catalog.title'))}</h1>
        <p>${escapeHtml(t('catalog.subtitle'))}</p>
      </div>

      <div class="filter-bar" role="tablist" aria-label="Category filter">
        ${state.categories.map((cat) => `
          <button
            type="button"
            role="tab"
            aria-selected="${state.selectedCategory === cat.id}"
            class="filter-pill ${state.selectedCategory === cat.id ? 'active' : ''}"
            data-category="${escapeHtml(cat.id)}"
          >${escapeHtml(loc(cat.name))}</button>
        `).join('')}
      </div>

      <p class="catalog-meta">${escapeHtml(t('catalog.countPrefix'))} ${filtered.length} ${escapeHtml(t('catalog.countSuffix'))}</p>

      ${filtered.length ? `
        <div class="product-grid">
          ${filtered.map(renderProductCard).join('')}
        </div>
      ` : `
        <div class="empty-state">
          <p style="margin:0 0 12px;">${escapeHtml(t('catalog.empty'))}</p>
          <button type="button" class="btn btn-secondary btn-sm" data-category="all">${escapeHtml(t('catalog.showAll'))}</button>
        </div>
      `}
    </div>
  `;
}

function renderPromotions() {
  if (!state.hasActivePromotion || !state.promotions.length) {
    els.main.innerHTML = `
      <div class="container view-enter">
        <div class="page-hero">
          <span class="section-kicker">${escapeHtml(t('promotions.kicker'))}</span>
          <h1 class="section-title">${escapeHtml(t('promotions.title'))}</h1>
          <p>${escapeHtml(t('promotions.emptyModal.title'))}</p>
        </div>
        <div class="empty-state" style="max-width:520px; margin:0 auto;">
          <p style="margin:0 0 18px; line-height:1.7;">${escapeHtml(t('promotions.emptyModal.message'))}</p>
          <a href="#catalog" class="btn btn-primary btn-sm">${escapeHtml(t('promotions.emptyModal.cta'))}</a>
        </div>
      </div>
    `;
    openPromoEmptyModal();
    return;
  }

  els.main.innerHTML = `
    <div class="container view-enter">
      <div class="page-hero">
        <span class="section-kicker">${escapeHtml(t('promotions.kicker'))}</span>
        <h1 class="section-title">${escapeHtml(t('promotions.title'))}</h1>
        <p>${escapeHtml(t('promotions.subtitle'))}</p>
      </div>

      <div class="promo-grid">
        ${state.promotions.map((promo) => {
          const theme = promo.badgeColor === 'matcha' ? 'theme-matcha' : promo.badgeColor === 'beige' ? 'theme-beige' : '';
          const conditions = loc(promo.conditions);
          return `
            <article class="promo-card ${theme}">
              <div class="promo-top">
                <span class="promo-badge">${escapeHtml(loc(promo.badge))}</span>
                <span class="promo-highlight">${escapeHtml(loc(promo.highlightText))}</span>
              </div>
              <h2 class="promo-title">${escapeHtml(loc(promo.title))}</h2>
              <p class="promo-subtitle">${escapeHtml(loc(promo.subtitle))}</p>
              <p class="promo-desc">${escapeHtml(loc(promo.description))}</p>
              ${Array.isArray(conditions) && conditions.length ? `
                <ul class="promo-conditions">
                  ${conditions.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
                </ul>
              ` : ''}
              <div class="promo-footer">
                <span class="promo-period">${escapeHtml(loc(promo.period))}</span>
                ${promo.code ? `
                  <button type="button" class="promo-code-btn" data-copy-code="${escapeHtml(promo.code)}" title="${escapeHtml(t('promotions.copyHint'))}">
                    <span>${escapeHtml(t('promotions.codeLabel'))}: ${escapeHtml(promo.code)}</span>
                    <span aria-hidden="true">⧉</span>
                  </button>
                ` : ''}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderAbout() {
  const steps = state.shop?.orderSteps || [];
  const social = state.shop?.socialLinks || {};
  const brandImg = state.shop?.brandImage || './images/brand-banner.jpg';
  const fbUrl = social.facebook || '#';

  els.main.innerHTML = `
    <div class="container view-enter">
      <div class="page-hero">
        <span class="section-kicker matcha">${escapeHtml(t('about.kicker'))}</span>
        <h1 class="section-title">${escapeHtml(t('about.title'))}</h1>
        <p>${escapeHtml(t('about.subtitle'))}</p>
      </div>

      <section class="about-story">
        <div class="about-media">
          <a href="${escapeHtml(fbUrl)}" target="_blank" rel="noopener noreferrer" class="brand-link-card" aria-label="${escapeHtml(t('about.fbBtn'))}">
            <img src="${escapeHtml(brandImg)}" alt="Hand of Art Brand" />
            <span class="brand-link-hint">${escapeHtml(t('hero.bannerHint'))}</span>
          </a>
        </div>
        <div class="about-text">
          <span class="section-kicker">${escapeHtml(t('about.storyKicker'))}</span>
          <h2>${escapeHtml(t('about.storyTitle'))}</h2>
          <p>${escapeHtml(loc(state.shop?.description))}</p>
          <p>${escapeHtml(t('about.storyP2'))}</p>
          <p style="font-size:13.5px; color:var(--text-light);">${escapeHtml(t('about.storyNote'))}</p>
        </div>
      </section>

      <section class="section" aria-labelledby="steps-heading">
        <div class="section-header" style="justify-content:center; text-align:center;">
          <div>
            <span class="section-kicker">${escapeHtml(t('about.stepsKicker'))}</span>
            <h2 class="section-title" id="steps-heading">${escapeHtml(t('about.stepsTitle'))}</h2>
          </div>
        </div>
        <div class="steps-grid">
          ${steps.map((s) => `
            <div class="step-card">
              <div class="step-number">${escapeHtml(s.step)}</div>
              <h3>${escapeHtml(loc(s.title))}</h3>
              <p>${escapeHtml(loc(s.detail))}</p>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="contact-card" aria-labelledby="contact-heading">
        <span class="section-kicker matcha">${escapeHtml(t('about.contactKicker'))}</span>
        <h2 class="section-title" id="contact-heading">${escapeHtml(t('about.contactTitle'))}</h2>
        <p style="margin:8px 0 0; color:var(--text-muted); font-size:14.5px;">${escapeHtml(t('about.contactSubtitle'))}</p>
        <div class="contact-links">
          ${(social.whatsappPhone || social.whatsappNumber) ? `
            <button type="button" class="social-btn line" data-open-whatsapp>
              ${whatsappIconSvg(16)}
              <span>${escapeHtml(t('about.waBtn'))}: ${escapeHtml(social.whatsappPhone || social.whatsappNumber)}</span>
            </button>
          ` : ''}
          ${social.facebook ? `<a href="${escapeHtml(social.facebook)}" target="_blank" rel="noopener noreferrer" class="social-btn fb">${escapeHtml(t('about.fbBtn'))}: ${escapeHtml(social.facebookLabel || 'Facebook')}</a>` : ''}
          ${social.instagram ? `<a href="${escapeHtml(social.instagram)}" target="_blank" rel="noopener noreferrer" class="social-btn ig">${escapeHtml(t('about.igBtn', 'IG'))}: ${escapeHtml(social.instagramLabel || 'Instagram')}</a>` : ''}
        </div>
      </section>
    </div>
  `;
}

/* ==========================================================================
   Product Detail Modal
   ========================================================================== */
function openProductModal(productId) {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return;

  state.activeProduct = product;
  state.activeImageIndex = 0;
  renderModalContent();

  els.modal.hidden = false;
  document.body.style.overflow = 'hidden';
  els.modalCloseBtn.focus();
}

function closeProductModal() {
  els.modal.hidden = true;
  if (els.waModal.hidden && els.promoEmptyModal.hidden) {
    document.body.style.overflow = '';
  }
  state.activeProduct = null;
}

function renderModalContent() {
  const p = state.activeProduct;
  if (!p) return;

  const images = p.images?.length ? p.images : ['./images/brand-banner.jpg'];
  const currentImg = images[state.activeImageIndex] || images[0];
  const hasSale = p.isSale && p.originalPrice && p.originalPrice > p.price;
  const social = state.shop?.socialLinks || {};
  const name = loc(p.name);
  const saleLabel = loc(p.saleLabel);

  els.modalBody.innerHTML = `
    <div class="modal-grid">
      <div class="gallery-wrap">
        <div class="gallery-main">
          <img id="modalMainImg" src="${escapeHtml(currentImg)}" alt="${escapeHtml(name)}" />
          ${images.length > 1 ? `
            <button type="button" class="gallery-nav gallery-prev" data-gallery-step="-1" aria-label="${escapeHtml(t('product.prevImage'))}">‹</button>
            <button type="button" class="gallery-nav gallery-next" data-gallery-step="1" aria-label="${escapeHtml(t('product.nextImage'))}">›</button>
          ` : ''}
        </div>
        ${images.length > 1 ? `
          <div class="gallery-thumbs">
            ${images.map((src, idx) => `
              <button
                type="button"
                class="thumb-btn ${idx === state.activeImageIndex ? 'active' : ''}"
                data-gallery-index="${idx}"
                aria-label="${idx + 1}"
              >
                <img src="${escapeHtml(src)}" alt="${escapeHtml(name)} ${idx + 1}" />
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <div class="detail-info">
        <div class="detail-badges">
          <span class="pill-tag">${escapeHtml(getCategoryName(p.category))}</span>
          ${hasSale && saleLabel ? `<span class="pill-tag sale">${escapeHtml(saleLabel)}</span>` : ''}
          <span class="pill-tag ${p.inStock ? 'instock' : 'outstock'}">
            ${escapeHtml(p.inStock ? t('product.inStock') : t('product.madeToOrderLong'))}
          </span>
        </div>

        <h2 class="detail-title" id="modalTitle">${escapeHtml(name)}</h2>

        <div class="detail-price">
          <span class="price-current ${hasSale ? 'sale' : ''}">${formatPrice(p.price)}</span>
          ${hasSale ? `<span class="price-original">${formatPrice(p.originalPrice)}</span>` : ''}
        </div>

        <p class="detail-desc">${escapeHtml(loc(p.description))}</p>

        <div class="detail-specs">
          <div class="spec-row">
            <span class="spec-label">${escapeHtml(t('product.codeLabel'))}</span>
            <span class="spec-value" style="font-family:var(--font-en); font-weight:600;">${escapeHtml(p.id.toUpperCase())}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">${escapeHtml(t('product.sizeLabel'))}</span>
            <span class="spec-value">${escapeHtml(loc(p.size))}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">${escapeHtml(t('product.materialLabel'))}</span>
            <span class="spec-value">${escapeHtml(loc(p.material))}</span>
          </div>
        </div>

        <div class="detail-actions">
          <button type="button" class="btn btn-primary" data-copy-product="${escapeHtml(name)} (${escapeHtml(p.id.toUpperCase())})">
            ${escapeHtml(t('product.copyBtn'))}
          </button>

          <div class="detail-chat-row">
            ${(social.whatsappPhone || social.whatsappNumber) ? `
              <button type="button" class="btn btn-matcha btn-sm" data-open-whatsapp>
                ${whatsappIconSvg(15)}
                <span>${escapeHtml(t('product.chatWhatsapp'))}</span>
              </button>
            ` : ''}
            ${social.facebook ? `<a href="${escapeHtml(social.facebook)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">${escapeHtml(t('product.chatFb'))}</a>` : ''}
            ${social.instagram ? `<a href="${escapeHtml(social.instagram)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">${escapeHtml(t('product.chatIg'))}</a>` : ''}
          </div>

          <button type="button" class="btn btn-secondary btn-sm" id="modalBackBtn" style="margin-top:4px;">
            ${escapeHtml(t('product.backBtn'))}
          </button>
        </div>
      </div>
    </div>
  `;
}

function updateGalleryImage(nextIndex) {
  const images = state.activeProduct?.images || [];
  if (!images.length) return;
  const wrapped = (nextIndex + images.length) % images.length;
  state.activeImageIndex = wrapped;

  const mainImg = document.getElementById('modalMainImg');
  if (mainImg) {
    mainImg.style.opacity = '0.35';
    setTimeout(() => {
      mainImg.src = images[wrapped];
      mainImg.style.opacity = '1';
    }, 90);
  }

  els.modalBody.querySelectorAll('.thumb-btn').forEach((btn, idx) => {
    btn.classList.toggle('active', idx === wrapped);
  });
}

/* ==========================================================================
   WhatsApp Popup Modal
   ========================================================================== */
function openWhatsAppModal() {
  renderWhatsAppModalContent();
  els.waModal.hidden = false;
  document.body.style.overflow = 'hidden';
  els.waCloseBtn.focus();
}

function closeWhatsAppModal() {
  els.waModal.hidden = true;
  if (els.modal.hidden && els.promoEmptyModal.hidden) {
    document.body.style.overflow = '';
  }
}

/* ==========================================================================
   Empty Promotions Popup Modal
   ========================================================================== */
function openPromoEmptyModal() {
  renderPromoEmptyModalContent();
  els.promoEmptyModal.hidden = false;
  document.body.style.overflow = 'hidden';
  els.promoEmptyCloseBtn.focus();
}

function closePromoEmptyModal({ redirectBack = false } = {}) {
  els.promoEmptyModal.hidden = true;
  if (els.modal.hidden && els.waModal.hidden) {
    document.body.style.overflow = '';
  }
  if (redirectBack) {
    const target = state.lastRoute && state.lastRoute !== 'promotions' ? state.lastRoute : 'home';
    window.location.hash = `#${target}`;
  }
}

function renderPromoEmptyModalContent() {
  els.promoEmptyBody.innerHTML = `
    <div class="promo-empty-icon" aria-hidden="true">
      <svg viewBox="0 0 64 64" width="40" height="40" fill="none">
        <circle cx="32" cy="18" r="9" fill="#E6B8B8" opacity="0.85"/>
        <circle cx="45" cy="27" r="9" fill="#E6B8B8" opacity="0.72"/>
        <circle cx="40" cy="43" r="9" fill="#D8C3A5" opacity="0.75"/>
        <circle cx="24" cy="43" r="9" fill="#D8C3A5" opacity="0.75"/>
        <circle cx="19" cy="27" r="9" fill="#E6B8B8" opacity="0.72"/>
        <circle cx="32" cy="31" r="8" fill="#FFFDF9"/>
        <path d="M32 35 C28 32 26 29.8 26 27.8 C26 26.2 27.2 25 28.8 25 C29.8 25 30.8 25.6 31.4 26.4 L32 27.2 L32.6 26.4 C33.2 25.6 34.2 25 35.2 25 C36.8 25 38 26.2 38 27.8 C38 29.8 36 32 32 35 Z" fill="#C98D8D"/>
      </svg>
    </div>
    <h2 class="promo-empty-title" id="promoEmptyTitle">${escapeHtml(t('promotions.emptyModal.title'))}</h2>
    <p class="promo-empty-msg">${escapeHtml(t('promotions.emptyModal.message'))}</p>
    <div class="promo-empty-actions">
      <a href="#catalog" class="btn btn-primary" data-promo-goto-catalog>${escapeHtml(t('promotions.emptyModal.cta'))}</a>
      <button type="button" class="btn btn-secondary btn-sm" data-promo-dismiss>${escapeHtml(t('promotions.emptyModal.close'))}</button>
    </div>
  `;
}

function renderWhatsAppModalContent() {
  const phoneDisplay = state.shop?.socialLinks?.whatsappPhone || '+856 20 xxxx xxxx';
  const waUrl = getWhatsAppUrl();

  els.waModalBody.innerHTML = `
    <div class="wa-icon-circle" aria-hidden="true">
      ${whatsappIconSvg(28)}
    </div>
    <span class="section-kicker matcha" style="margin-bottom:4px;">${escapeHtml(t('whatsappModal.kicker'))}</span>
    <h2 class="wa-title" id="waModalTitle">${escapeHtml(t('whatsappModal.title'))}</h2>
    <p class="wa-desc">${escapeHtml(t('whatsappModal.desc'))}</p>

    <div class="wa-phone-box">
      <span class="wa-phone-label">${escapeHtml(t('whatsappModal.phoneLabel'))}</span>
      <span class="wa-phone-value">${escapeHtml(phoneDisplay)}</span>
    </div>

    <div class="wa-actions">
      <button type="button" class="btn btn-secondary" data-copy-phone="${escapeHtml(phoneDisplay)}">
        ${escapeHtml(t('whatsappModal.copyBtn'))}
      </button>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-matcha">
        ${whatsappIconSvg(16)}
        <span>${escapeHtml(t('whatsappModal.chatBtn'))}</span>
      </a>
    </div>
  `;
}

/* ==========================================================================
   Hash Router
   ========================================================================== */
function parseRoute() {
  const rawHash = (window.location.hash || '#home').slice(1);
  const [routePart, queryPart] = rawHash.split('?');
  const route = ['home', 'catalog', 'promotions', 'about'].includes(routePart) ? routePart : 'home';
  const params = new URLSearchParams(queryPart || '');
  return { route, params };
}

function setActiveNav(route) {
  document.querySelectorAll('[data-route]').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === route);
  });
}

function closeMobileMenu() {
  els.mobileNav.hidden = true;
  els.menuToggle.setAttribute('aria-expanded', 'false');
}

function handleRouteChange(options = {}) {
  const { route, params } = parseRoute();
  if (route !== 'promotions') {
    state.lastRoute = route;
    if (!els.promoEmptyModal.hidden) {
      closePromoEmptyModal({ redirectBack: false });
    }
  }
  setActiveNav(route);
  closeMobileMenu();
  stopCarousel();

  if (route === 'catalog') {
    const cat = params.get('category');
    if (cat && state.categories.some((c) => c.id === cat)) {
      state.selectedCategory = cat;
    } else if (!cat && !options.preserveScroll) {
      state.selectedCategory = 'all';
    }
    renderCatalog();
  } else if (route === 'promotions') {
    renderPromotions();
  } else if (route === 'about') {
    renderAbout();
  } else {
    renderHome();
  }

  if (!options.preserveScroll) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

/* ==========================================================================
   Events
   ========================================================================== */
function bindEvents() {
  // Language Switcher buttons
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.lang);
    });
  });

  // Mobile menu toggle
  els.menuToggle.addEventListener('click', () => {
    const isExpanded = els.menuToggle.getAttribute('aria-expanded') === 'true';
    els.menuToggle.setAttribute('aria-expanded', String(!isExpanded));
    els.mobileNav.hidden = isExpanded;
  });

  // Global delegated handler for WhatsApp popup triggers
  document.addEventListener('click', (e) => {
    const waTrigger = e.target.closest('[data-open-whatsapp]');
    if (waTrigger) {
      openWhatsAppModal();
      return;
    }

    const copyPhoneBtn = e.target.closest('[data-copy-phone]');
    if (copyPhoneBtn) {
      copyText(copyPhoneBtn.dataset.copyPhone, t('toast.copiedPhone'));
    }
  });

  // Delegated clicks inside main
  els.main.addEventListener('click', (e) => {
    const carouselArrow = e.target.closest('[data-carousel-step]');
    if (carouselArrow) {
      e.stopPropagation();
      setCarouselSlide(carouselIndex + Number(carouselArrow.dataset.carouselStep));
      startCarousel(); // reset 5s timer on manual change
      return;
    }

    const carouselDot = e.target.closest('[data-carousel-dot]');
    if (carouselDot) {
      e.stopPropagation();
      setCarouselSlide(Number(carouselDot.dataset.carouselDot));
      startCarousel(); // reset 5s timer on manual change
      return;
    }

    const productCard = e.target.closest('[data-product-id]');
    if (productCard) {
      openProductModal(productCard.dataset.productId);
      return;
    }

    const catBtn = e.target.closest('[data-category]');
    if (catBtn) {
      state.selectedCategory = catBtn.dataset.category;
      renderCatalog();
      return;
    }

    const codeBtn = e.target.closest('[data-copy-code]');
    if (codeBtn) {
      const code = codeBtn.dataset.copyCode;
      const msg = t('toast.copiedCode', 'Copied {code}').replace('{code}', code);
      copyText(code, msg);
    }
  });

  // Product modal events
  els.modalCloseBtn.addEventListener('click', closeProductModal);
  els.modal.addEventListener('click', (e) => {
    if (e.target === els.modal || e.target.closest('#modalBackBtn')) {
      closeProductModal();
      return;
    }
    const thumb = e.target.closest('[data-gallery-index]');
    if (thumb) {
      updateGalleryImage(Number(thumb.dataset.galleryIndex));
      return;
    }
    const stepBtn = e.target.closest('[data-gallery-step]');
    if (stepBtn) {
      updateGalleryImage(state.activeImageIndex + Number(stepBtn.dataset.galleryStep));
      return;
    }
    const copyProductBtn = e.target.closest('[data-copy-product]');
    if (copyProductBtn) {
      copyText(copyProductBtn.dataset.copyProduct, t('toast.copiedProduct'));
    }
  });

  // WhatsApp modal events
  els.waCloseBtn.addEventListener('click', closeWhatsAppModal);
  els.waModal.addEventListener('click', (e) => {
    if (e.target === els.waModal) {
      closeWhatsAppModal();
    }
  });

  // Empty promotions modal events
  els.promoEmptyCloseBtn.addEventListener('click', () => closePromoEmptyModal({ redirectBack: true }));
  els.promoEmptyModal.addEventListener('click', (e) => {
    if (e.target === els.promoEmptyModal || e.target.closest('[data-promo-dismiss]')) {
      closePromoEmptyModal({ redirectBack: true });
      return;
    }
    if (e.target.closest('[data-promo-goto-catalog]')) {
      closePromoEmptyModal({ redirectBack: false });
    }
  });

  // Keyboard accessibility
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.promoEmptyModal.hidden) {
        closePromoEmptyModal({ redirectBack: true });
      } else if (!els.waModal.hidden) {
        closeWhatsAppModal();
      } else if (!els.modal.hidden) {
        closeProductModal();
      }
    }
    if (!els.modal.hidden && els.waModal.hidden && els.promoEmptyModal.hidden) {
      if (e.key === 'ArrowRight') updateGalleryImage(state.activeImageIndex + 1);
      if (e.key === 'ArrowLeft') updateGalleryImage(state.activeImageIndex - 1);
    }
  });

  window.addEventListener('hashchange', () => handleRouteChange());
}

/* ==========================================================================
   Init
   ========================================================================== */
async function init() {
  state.lang = getInitialLang();
  bindEvents();
  try {
    await loadData();
    applyStaticTranslations();
    renderFooterInfo();
    handleRouteChange();
  } catch (err) {
    console.error(err);
    els.main.innerHTML = `
      <div class="container error-state">
        <div class="error-card">
          <h2 style="margin-top:0;">${escapeHtml(t('error.title', 'Unable to load catalog JSON files'))}</h2>
          <p>${escapeHtml(t('error.line1', 'Opening index.html directly blocks reading .json files.'))}</p>
          <p style="margin-bottom:0;">${escapeHtml(t('error.line2', 'Use VS Code Live Server, python -m http.server, or GitHub Pages.'))}</p>
        </div>
      </div>
    `;
  }
}

init();

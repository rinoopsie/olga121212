/**
 * REDWERK — UI scripts
 * - Cookie consent (granular)
 * - Brands "snake marquee"
 */

/* =========================================================
   Cookie Consent (granular categories)
   ========================================================= */
(function () {
  const STORAGE_KEY = 'rwkConsent.v1';
  const DEFAULTS = { necessary: true, preferences: false, analytics: false, marketing: false };
  const ONE_YEAR = 365 * 24 * 60 * 60 * 1000;

  const $banner = document.getElementById('cookie-banner');
  const $modal = document.getElementById('cookie-modal');
  const $form = document.getElementById('cookie-form');

  const $openSettings  = document.getElementById('cookie-settings-open');
  const $closeSettings = document.getElementById('cookie-settings-close');
  const $accept  = document.getElementById('cookie-accept');
  const $decline = document.getElementById('cookie-decline');

  const $accept2 = document.getElementById('cookie-accept-inside');
  const $decline2 = document.getElementById('cookie-decline-inside');
  const $save = document.getElementById('cookie-save');

  // Allow "Manage cookies" triggers anywhere on the page
  document.querySelectorAll('[data-cookie-manage]').forEach(el => {
    el.addEventListener('click', () => openModal());
  });

  function isDNT() {
    return (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1');
  }

  function readConsent() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.ts || (Date.now() - data.ts) > ONE_YEAR) return null;
      return data.value;
    } catch (e) {
      return null;
    }
  }

  function saveConsent(value) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ value, ts: Date.now() }));
    } catch (e) { /* storage may be blocked */ }
    // Minimal cookie so server-side can detect (optional)
    document.cookie = 'rwk_consent=' + encodeURIComponent(JSON.stringify(value)) +
      '; Max-Age=' + ((ONE_YEAR / 1000) | 0) + '; Path=/; SameSite=Lax';
  }

  function showBanner() { if ($banner) $banner.classList.remove('hidden'); }
  function hideBanner() { if ($banner) $banner.classList.add('hidden'); }
  function openModal()  { if ($modal) { $modal.classList.remove('hidden'); $modal.classList.add('flex'); } }
  function closeModal() { if ($modal) { $modal.classList.add('hidden'); $modal.classList.remove('flex'); } }

  function getFormValues() {
    if (!$form) return { ...DEFAULTS };
    return {
      necessary: true,
      preferences: !!$form.querySelector('input[name="preferences"]')?.checked,
      analytics:   !!$form.querySelector('input[name="analytics"]')?.checked,
      marketing:   !!$form.querySelector('input[name="marketing"]')?.checked,
    };
  }

  function setFormValues(v) {
    if (!$form) return;
    const pref = $form.querySelector('input[name="preferences"]');
    const anal = $form.querySelector('input[name="analytics"]');
    const mkt  = $form.querySelector('input[name="marketing"]');
    if (pref) pref.checked = !!v.preferences;
    if (anal) anal.checked = !!v.analytics;
    if (mkt)  mkt.checked  = !!v.marketing;
  }

  // Activate scripts that were deferred until consent:
  // <script type="text/plain" data-cookie-category="analytics"> ... </script>
  function runDeferred(category) {
    const nodes = document.querySelectorAll('script[type="text/plain"][data-cookie-category="' + category + '"]');
    nodes.forEach(node => {
      const s = document.createElement('script');
      // Copy attributes except "type" and "data-cookie-category"
      Array.from(node.attributes).forEach(({ name, value }) => {
        if (name === 'type' || name === 'data-cookie-category') return;
        s.setAttribute(name, value);
      });
      if (node.src) {
        s.src = node.getAttribute('src'); // external deferred
      } else {
        s.text = node.text || node.textContent || '';
      }
      node.parentNode.replaceChild(s, node);
    });
  }

  // Dynamically load GA4 ONLY when analytics consent is true
  function loadGA4() {
    if (window.__gaLoaded) return;
    const GA_MEASUREMENT_ID = 'G-XXXXXXXX'; // TODO: replace with your GA4 ID
    if (!GA_MEASUREMENT_ID || GA_MEASUREMENT_ID === 'G-XXXXXXXX') return;

    const gtagSrc = document.createElement('script');
    gtagSrc.async = true;
    gtagSrc.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_MEASUREMENT_ID);
    document.head.appendChild(gtagSrc);

    window.dataLayer = window.dataLayer || [];
    function gtag(){ window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag('js', new Date());
    gtag('config', GA_MEASUREMENT_ID, { anonymize_ip: true });
    window.__gaLoaded = true;
  }

  // Hook to enable other stacks (e.g., Meta Pixel) only on consent
  function enableByCategory(consent) {
    if (consent.analytics) {
      loadGA4();
      runDeferred('analytics');
    }
    if (consent.marketing) {
      runDeferred('marketing');
    }
    if (consent.preferences) {
      runDeferred('preferences');
    }
  }

  function applyConsent(consent) {
    enableByCategory(consent);
    document.dispatchEvent(new CustomEvent('rwk:consentApplied', { detail: consent }));
  }

  // Public API
  window.RWKConsent = {
    get: () => readConsent() || { ...DEFAULTS },
    set: (value) => { saveConsent(value); applyConsent(value); },
    open: openModal,
    revokeAll: () => {
      const v = { ...DEFAULTS, preferences: false, analytics: false, marketing: false };
      saveConsent(v);
      document.dispatchEvent(new CustomEvent('rwk:consentRevoked'));
    }
  };

  // Initial flow
  let consent = readConsent();

  // Respect Do Not Track: если включен DNT и нет сохранённого выбора — не показываем баннер, всё OFF
  if (!consent && isDNT()) {
    consent = { ...DEFAULTS, preferences: false, analytics: false, marketing: false };
    saveConsent(consent);
  }

  if (!consent) {
    showBanner();
  } else {
    setFormValues(consent);
    applyConsent(consent);
  }

  // UI handlers (все — с безопасной проверкой)
  $openSettings?.addEventListener('click', openModal);
  $closeSettings?.addEventListener('click', closeModal);

  $accept?.addEventListener('click', () => {
    const v = { necessary: true, preferences: true, analytics: true, marketing: true };
    saveConsent(v); setFormValues(v); applyConsent(v); hideBanner(); closeModal();
  });

  $decline?.addEventListener('click', () => {
    const v = { ...DEFAULTS, preferences: false, analytics: false, marketing: false };
    saveConsent(v); setFormValues(v); /* не активируем ничего */ hideBanner(); closeModal();
  });

  $accept2?.addEventListener('click', () => {
    const v = { necessary: true, preferences: true, analytics: true, marketing: true };
    saveConsent(v); setFormValues(v); applyConsent(v); hideBanner(); closeModal();
  });

  $decline2?.addEventListener('click', () => {
    const v = { ...DEFAULTS, preferences: false, analytics: false, marketing: false };
    saveConsent(v); setFormValues(v); /* не активируем ничего */ hideBanner(); closeModal();
  });

  $save?.addEventListener('click', () => {
    const v = getFormValues();
    saveConsent(v); applyConsent(v); hideBanner(); closeModal();
  });
})();


/* =========================================================
   Brands Marquee with JS Fallback
   ========================================================= */
(function () {
  document.addEventListener('DOMContentLoaded', function() {
    const brandsContainer = document.querySelector('.brands-container');
    
    if (!brandsContainer) return;

    const scrolls = document.querySelectorAll('.brands-scroll, .brands-scroll-reverse');
    
    // Пытаемся применить CSS анимации
    scrolls.forEach((scroll) => {
      scroll.style.animation = 'none';
      
      setTimeout(() => {
        if (scroll.classList.contains('brands-scroll-reverse')) {
          scroll.style.animation = 'brands-scroll-reverse 90s linear infinite';
        } else {
          scroll.style.animation = 'brands-scroll 90s linear infinite';
        }
      }, 50);
    });
    
    // JS fallback если CSS анимации не сработали
    setTimeout(() => {
      const firstScroll = scrolls[0];
      if (firstScroll && getComputedStyle(firstScroll).animation.includes('none')) {
        applyJSAnimation();
      }
    }, 100);

    function applyJSAnimation() {
      const scrolls = document.querySelectorAll('.brands-scroll, .brands-scroll-reverse');
      
      scrolls.forEach((scroll) => {
        const isReverse = scroll.classList.contains('brands-scroll-reverse');
        let position = isReverse ? -50 : 0;
        
        function animate() {
          if (isReverse) {
            position += 0.033;
            if (position >= 0) position = -50;
          } else {
            position -= 0.033;
            if (position <= -50) position = 0;
          }
          
          scroll.style.transform = `translateX(${position}%)`;
          requestAnimationFrame(animate);
        }
        
        animate();
      });
    }
  });
})();
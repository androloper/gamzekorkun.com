// The site uses a single-level menu; no general-purpose theme runtime is needed.
(() => {
  const header = document.querySelector('#header');
  const wrap = header?.querySelector('#header-wrap');
  const trigger = header?.querySelector('.primary-menu-trigger');
  const button = trigger?.querySelector('button');
  const nav = header?.querySelector('.primary-menu');
  const menu = nav?.querySelector('.menu-container');
  if (!header || !wrap || !button || !nav || !menu) return;
  const body = document.body;
  const desktop = matchMedia(`(min-width: ${Number(body.dataset.menuBreakpoint) || 1200}px)`);
  const darkAtTop = header.classList.contains('dark') && !header.classList.contains('not-dark');
  const included = document.querySelector('.include-header');
  let open = false;
  let scheduled = false;

  const setOpen = value => {
    open = value && !desktop.matches;
    trigger.classList.toggle('primary-menu-trigger-active', open);
    nav.classList.toggle('primary-menu-active', open);
    menu.classList.toggle('d-block', open);
    body.classList.toggle('primary-menu-open', open);
    body.classList.toggle('primary-menu-open-all', open);
    button.setAttribute('aria-expanded', String(open));
    const label = open ? 'Menüyü kapat' : 'Menüyü aç';
    button.setAttribute('aria-label', label);
    button.title = label;
    // Keep closed mobile links out of keyboard navigation and the accessibility tree.
    nav.inert = !desktop.matches && !open;
  };
  nav.id = 'primary-navigation';
  button.setAttribute('aria-controls', nav.id);
  wrap.dataset.bsTheme = 'light';

  const updateHeader = () => {
    scheduled = false;
    const sticky = desktop.matches && scrollY > header.offsetTop;
    header.classList.toggle('sticky-header', sticky);
    header.classList.toggle('sticky-header-shrink', sticky && scrollY - header.offsetTop > 300);
    header.classList.toggle('dark', darkAtTop && desktop.matches && !sticky);
    wrap.classList.toggle('not-dark', !desktop.matches || sticky);
  };
  const layout = () => {
    body.classList.toggle('is-expanded-menu', desktop.matches);
    setOpen(false);
    updateHeader();
    // Match the existing transparent desktop header without changing mobile flow.
    if (included) included.style.marginTop = desktop.matches ? `${-header.offsetHeight}px` : '';
  };
  button.addEventListener('click', () => setOpen(!open));
  nav.addEventListener('click', event => {
    if (event.target.closest('a') && open) setOpen(false);
  });
  document.addEventListener('click', event => {
    if (open && !event.target.closest('.primary-menu, .primary-menu-trigger')) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && open) { setOpen(false); button.focus(); }
  });
  window.addEventListener('scroll', () => {
    if (!scheduled) { scheduled = true; requestAnimationFrame(updateHeader); }
  }, {passive:true});
  desktop.addEventListener('change', layout);
  layout();
})();

// Metin kopyalama koruması: e-posta, telefon ve form alanları dışında kopyalamayı engeller.
(() => {
  const ALLOW = '.cp-copyable, a[href^="mailto:"], a[href^="tel:"], input, textarea, select';
  const allowed = node => {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    return !!(el && el.closest(ALLOW));
  };
  const guard = event => {
    const active = document.activeElement;
    if (active && active.matches && active.matches('input, textarea, select')) return;
    const sel = document.getSelection();
    if (!sel || sel.isCollapsed) return;
    if (allowed(sel.anchorNode) && allowed(sel.focusNode)) return;
    event.preventDefault();
  };
  document.addEventListener('copy', guard);
  document.addEventListener('cut', guard);
  document.addEventListener('dragstart', event => {
    if (!allowed(event.target)) event.preventDefault();
  });
})();

// Telefon alanı denetimi: yalnızca rakam ve + ( ) - boşluk karakterlerine izin verir,
// gönderimden önce geçerli bir numara olup olmadığını kontrol eder (iletişim formu + modal).
(() => {
  const SELECTOR = 'input[type="tel"][name="telefon"]';
  const MESSAGE = 'Lütfen geçerli bir telefon numarası girin (ör. 0546 959 35 00 veya yurt dışı için +41 79 123 45 67).';

  // 05… / 5… ile başlayan numaralar Türkiye cep formatına göre denetlenir.
  // + veya 00 ile başlayan numaralar uluslararası (E.164: ülke kodu dahil 8–15 hane) kabul edilir.
  // Diğer yerel yazımlar (ör. ABD 212 555 1234, İsviçre 079 123 45 67) 7–15 hane arasında kabul edilir.
  const isValidPhone = value => {
    const trimmed = value.trim();
    let digits = trimmed.replace(/\D/g, '');
    if (!digits) return false;
    let international = trimmed.startsWith('+');
    if (!international && digits.startsWith('00')) { digits = digits.slice(2); international = true; }
    if (international) {
      if (digits.startsWith('90')) return digits.length === 12;
      return digits.length >= 8 && digits.length <= 15 && digits[0] !== '0';
    }
    if (digits.startsWith('05')) return digits.length === 11;
    if (digits.startsWith('5')) return digits.length === 10;
    return digits.length >= 7 && digits.length <= 15;
  };

  const check = input => {
    const value = input.value;
    input.setCustomValidity(value && !isValidPhone(value) ? MESSAGE : '');
  };

  document.addEventListener('input', event => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches(SELECTOR)) return;
    const cleaned = input.value.replace(/[^\d+()\-\s]/g, '').replace(/(?!^)\+/g, '');
    if (cleaned !== input.value) {
      const pos = Math.max(0, (input.selectionStart || 0) - (input.value.length - cleaned.length));
      input.value = cleaned;
      try { input.setSelectionRange(pos, pos); } catch (e) {}
    }
    check(input);
  });

  document.addEventListener('invalid', event => {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.matches(SELECTOR)) {
      if (input.validity.valueMissing) input.setCustomValidity('');
      else check(input);
    }
  }, true);

  // Gönderim öncesi son kontrol (yapıştırma/otomatik doldurma için)
  document.addEventListener('submit', event => {
    event.target.querySelectorAll?.(SELECTOR).forEach(check);
  }, true);
})();

// Üst menüdeki "Klinik Psikolog Gamze Korkun" yazısına tıklanınca ana sayfada görüşme penceresinin açılması için işaret bırakır.
document.addEventListener('click', event => {
  if (event.target instanceof Element && event.target.closest('#logo a')) {
    try { sessionStorage.setItem('cp-modal-logo', '1'); } catch (e) {}
  }
});

// Sabit "Görüşme Talebi Oluştur" butonu sayfanın en altında telif şeridinin üstünde durur,
// böylece şeritteki yazı ve logoların üzerine binmez.
(() => {
  const cta = document.querySelector('.cp-floating-cta');
  const bar = document.getElementById('copyrights');
  if (!cta || !bar) return;
  let queued = false;
  const update = () => {
    queued = false;
    const lift = Math.max(0, Math.round(window.innerHeight - bar.getBoundingClientRect().top));
    cta.style.setProperty('--cp-cta-lift', lift + 'px');
  };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  update();
})();

// Sayfalar arası geçiş: site içindeki başka bir sayfaya giden bağlantıya tıklanınca logolu perde açılır.
// Yeni sayfa perdenin arkasında yüklenir; tıklamadan itibaren toplam süre 1,2 saniyedir (süreyi sayfa başındaki betik hesaplar).
(() => {
  const root = document.documentElement;
  const KEY = 'cp-loader';
  const FADE = 230;
  const clear = () => root.classList.remove('cp-loader', 'cp-loader-leave', 'cp-loader-arrive');
  const pagePath = path => path.replace(/index\.html$/, '');

  if (root.classList.contains('cp-loader-arrive')) {
    setTimeout(clear, Math.max(0, (window.cpLoaderEnd || 0) - Date.now()) + 500);
  }
  // Logo önceden indirilir; ilk geçişte de hemen görünür.
  window.addEventListener('load', () => { new Image().src = '/images/loader-logo.webp'; });
  // Tarayıcının geri/ileri tuşuyla dönülen sayfada perde açık kalmasın.
  window.addEventListener('pageshow', event => { if (event.persisted) clear(); });

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || pagePath(url.pathname) === pagePath(location.pathname)) return;
    try { sessionStorage.setItem(KEY, String(Date.now())); } catch (e) { return; }
    event.preventDefault();
    if (root.classList.contains('cp-loader-leave')) return;
    clear();
    root.classList.add('cp-loader', 'cp-loader-leave');
    setTimeout(() => { location.href = url.href; }, FADE);
    setTimeout(clear, 10000); // Sayfa açılamazsa perde ekranda takılı kalmaz.
  });
})();

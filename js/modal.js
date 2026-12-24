// Görüşme talebi açılır penceresi. Yalnızca şu durumlarda açılır:
//  1) Site dışarıdan ilk kez açıldığında (Google, adres çubuğu, başka bir site vb.),
//  2) Ana sayfa yenilendiğinde,
//  3) Üst menüdeki "Klinik Psikolog Gamze Korkun" yazısına tıklanarak ana sayfaya gelindiğinde.
// Site içi gezinmede (blog yazısına geçiş vb.) ve geri/ileri tuşlarında açılmaz.
// İletişim sayfasındaki formla aynı alanları ve aynı EmailJS gönderimini kullanır.
(() => {
  if (!('HTMLDialogElement' in window)) return;
  if (document.querySelector('[data-contact-form]')) return; // İletişim sayfasında açılmaz.

  const shouldOpen = (() => {
    let fromLogo = false;
    try { fromLogo = sessionStorage.getItem('cp-modal-logo') === '1'; sessionStorage.removeItem('cp-modal-logo'); } catch (e) {}
    const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    const type = nav ? nav.type : 'navigate';
    if (type === 'back_forward') return false;
    const isHome = location.pathname === '/' || location.pathname === '/index.html';
    if (isHome && (fromLogo || type === 'reload')) return true;
    let internal = false;
    try { internal = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
    return type === 'navigate' && !internal;
  })();
  if (!shouldOpen) return;

  const OPEN_DELAY = 1500;
  const EMAILJS_SRC = '/js/vendor/emailjs-5.0.2.min.js';

  const dialog = document.createElement('dialog');
  dialog.className = 'cp-modal';
  dialog.setAttribute('aria-labelledby', 'cp-modal-title');
  dialog.setAttribute('aria-describedby', 'cp-modal-desc');
  dialog.innerHTML = `
    <div class="cp-modal-card" tabindex="-1">
      <button type="button" class="cp-modal-close" data-modal-close aria-label="Pencereyi kapat"><i class="bi-x-lg" aria-hidden="true"></i></button>
      <div class="cp-modal-head">
        <p class="cp-modal-eyebrow">Klinik Psikolog Gamze Korkun</p>
        <h2 id="cp-modal-title" class="cp-modal-title">Görüşme Talebi Oluştur</h2>
        <p id="cp-modal-desc" class="cp-modal-desc">Adınızı, telefon numaranızı ve kısaca nasıl bir destek aradığınızı yazın; size en kısa sürede dönüş yapayım.</p>
      </div>
      <form class="contact-form cp-modal-form" method="post" novalidate>
        <div class="contact-form-row">
          <div class="form-group">
            <label for="cp-modal-ad">Ad Soyad</label>
            <input id="cp-modal-ad" name="ad_soyad" type="text" minlength="2" maxlength="100" autocomplete="name" placeholder="Adınız ve soyadınız" required>
          </div>
          <div class="form-group">
            <label for="cp-modal-tel">Telefon Numarası</label>
            <input id="cp-modal-tel" name="telefon" type="tel" inputmode="tel" autocomplete="tel" minlength="10" maxlength="20" placeholder="05xx xxx xx xx" required>
          </div>
        </div>
        <div class="form-group">
          <label for="cp-modal-mesaj">Mesaj</label>
          <textarea id="cp-modal-mesaj" name="mesaj" rows="4" minlength="10" maxlength="5000" placeholder="Mesajınızı buraya yazabilirsiniz" required></textarea>
        </div>
        <button class="cp-btn-primary contact-submit cp-modal-submit" type="submit">GÖNDER <i class="bi-arrow-right" aria-hidden="true"></i></button>
        <p class="contact-form-status cp-modal-status" role="status" aria-live="polite"></p>
      </form>
      <p class="cp-modal-alt">Dilerseniz <a class="cp-copyable" draggable="false" href="tel:+905469593500">+90 546 959 35 00</a> numarasından da ulaşabilirsiniz.</p>
    </div>`;
  document.body.appendChild(dialog);

  const form = dialog.querySelector('form');
  const submit = form.querySelector('button[type="submit"]');
  const status = form.querySelector('[role="status"]');
  const showStatus = (message, state) => { status.textContent = message; status.dataset.state = state; };

  let emailjsReady = null;
  const loadEmailjs = () => {
    if (window.emailjs?.sendForm) return Promise.resolve(window.emailjs);
    if (!emailjsReady) {
      emailjsReady = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = EMAILJS_SRC; script.async = true;
        script.onload = () => window.emailjs?.sendForm ? resolve(window.emailjs) : reject(new Error('emailjs'));
        script.onerror = () => { emailjsReady = null; reject(new Error('emailjs')); };
        document.head.appendChild(script);
      });
    }
    return emailjsReady;
  };

  let lastFocus = null;
  const open = () => {
    if (dialog.open) return;
    lastFocus = document.activeElement;
    dialog.showModal();
    document.documentElement.classList.add('cp-modal-open');
    dialog.querySelector('.cp-modal-card').focus({preventScroll: true});
    loadEmailjs().catch(() => {});
  };
  const close = () => {
    if (!dialog.open) return;
    dialog.close();
  };
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('cp-modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll: true});
  });

  dialog.querySelector('[data-modal-close]').addEventListener('click', close);
  // Kartın dışına (karartılmış alana) tıklanınca kapanır.
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    submit.disabled = true;
    showStatus('Mesajınız gönderiliyor…', 'pending');
    try {
      const emailService = await loadEmailjs();
      await emailService.sendForm('service_bb98jq8', 'template_uwamon9', form, { publicKey: '6JXz-O9lJsbtA6ivO' });
      form.reset();
      showStatus('Mesajınız gönderildi. Teşekkür ederiz, en kısa sürede dönüş yapacağım.', 'success');
      setTimeout(close, 3500);
    } catch (error) {
      const message = error?.status === 429
        ? 'Lütfen kısa bir süre bekleyip tekrar deneyin.'
        : 'Mesajınız gönderilemedi. Lütfen tekrar deneyin veya telefon ya da e-posta ile iletişime geçin.';
      showStatus(message, 'error');
    } finally {
      submit.disabled = false;
    }
  });

  // Sayfa geçiş perdesi açıksa önce onun kapanması beklenir.
  window.addEventListener('load', () => setTimeout(open, OPEN_DELAY + Math.max(0, (window.cpLoaderEnd || 0) - Date.now())));
})();

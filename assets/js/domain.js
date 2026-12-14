/* Shared cart identifiers. Keep this in sync with normCart_ on the server. */
(function () {
  function normalizeCart(value) {
    let raw = String(value || '').toUpperCase().replace(/[\s\-_]+/g, '');
    if (/^0C\d+$/.test(raw)) raw = 'OC' + raw.slice(2);
    const match = raw.match(/^(MC|OC|SC|SM|CP)(\d+)$/);
    return match ? match[1] + ' ' + match[2].padStart(2, '0') : raw;
  }

  function cartFromQR(value) {
    let raw = String(value || '').trim();
    if (!raw || raw.length > 1024) return null;
    try { raw = decodeURIComponent(raw); } catch (_) {}
    if (/^https?:\/\//i.test(raw)) {
      try {
        const url = new URL(raw);
        raw = url.searchParams.get('cart') || url.searchParams.get('c') ||
          url.searchParams.get('carrinho') || url.hash.slice(1) ||
          url.pathname.split('/').filter(Boolean).pop() || '';
      } catch (_) { return null; }
    }
    try { raw = decodeURIComponent(raw); } catch (_) {}
    const cart = normalizeCart(raw);
    // Includes registered nonstandard carts such as Q01 and R22. A website,
    // config URL or any random text must never become a cart identifier.
    return /^[A-Z]{1,4}\s?\d{1,4}$/.test(cart) ? cart : null;
  }

  function csvCell(value) {
    let text = String(value == null ? '' : value);
    if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  window.VammoDomain = Object.freeze({ normalizeCart, cartFromQR, csvCell });
})();

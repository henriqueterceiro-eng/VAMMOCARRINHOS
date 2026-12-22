/* In-app delivery notices. Opening a notice never accepts a delivery. */
(function () {
  if (!document.body.classList.contains('app-checkin')) return;
  let loading = false, queued = false, generation = 0, currentEmail = '', banner;
  function identity() { return String(getStoredUser()?.email || '').toLowerCase(); }
  function credential() { try { const value = sessionStorage.getItem('vammo_nc_credential') || '', claims = decodeJwtPayload(value); return claims?.email?.toLowerCase() === identity() && claims.exp * 1000 > Date.now() + 10000 ? value : ''; } catch (_) { return ''; } }
  function clear() { generation++; currentEmail = ''; loading = false; queued = false; if (banner) { banner.hidden = true; banner.replaceChildren(); } }
  async function refresh() {
    if (document.hidden) return;
    const email = identity(); if (email !== currentEmail) { clear(); currentEmail = email; }
    const token = credential(); if (!email || !token) return;
    if(loading){queued=true;return;}
    if (getConfig().webhookUrl !== DEFAULT_WEBHOOK_URL) return;
    loading = true; const expected = generation, controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(DEFAULT_WEBHOOK_URL, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ _action: 'ncFlow.inbox', audience: 'mechanic', credential: token }), signal: controller.signal });
      const data = await response.json(); if (!response.ok || !data.ok || data.email !== email || !Array.isArray(data.deliveries)) return;
      if (expected !== generation || identity() !== email) return;
      banner.replaceChildren(); banner.hidden = !data.deliveries.length; if (!data.deliveries.length) return;
      const text = document.createElement('strong'); text.textContent = data.deliveries.length === 1 ? 'Você tem uma ferramenta para conferir e aceitar.' : 'Você tem ' + data.deliveries.length + ' ferramentas para conferir e aceitar.';
      const details = document.createElement('span'); details.textContent = data.deliveries.slice(0, 3).map(order => order.cart + ': ' + order.tool).join(' • ');
      const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Conferir recebimento'; button.onclick = () => VammoNCFlow.openInbox();
      banner.append(text, details, button);
    } catch (_) { /* Keep the last confirmed notice if the connection fails. */ }
    finally { clearTimeout(timer); if (expected === generation) {loading = false;if(queued){queued=false;queueMicrotask(refresh);}} }
  }
  function init() {
    banner = document.createElement('aside'); banner.id = 'nc-delivery-inbox'; banner.hidden = true; banner.setAttribute('aria-live', 'polite'); banner.setAttribute('aria-label', 'Ferramentas aguardando seu recebimento'); document.getElementById('main-content').prepend(banner);
    for (const name of ['doLogout', 'trocarUsuario']) { const original = window[name]; if (original) window[name] = function (...args) { clear(); return original(...args); }; }
    document.addEventListener('vammo:logout', clear); document.addEventListener('vammo:nc-updated', refresh); document.addEventListener('vammo:nc-credential', refresh); document.addEventListener('vammo:user-authenticated', refresh); document.addEventListener('visibilitychange', refresh); addEventListener('online', refresh); setInterval(refresh, 30000); refresh();
  }
  window.VammoNCInbox = { refresh, clear };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

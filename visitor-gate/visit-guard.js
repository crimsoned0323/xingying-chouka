(() => {
  let checking = false;
  async function check() {
    if (checking || document.hidden) return;
    checking = true;
    try {
      const response = await fetch('/__access/status', { cache: 'no-store', credentials: 'same-origin', headers: { 'X-Hoshi-Active': '1' } });
      if (!response.ok) return;
      const status = await response.json();
      if (status.open === false) location.replace('/?paused=1');
    } catch { /* A brief offline period must not erase a player's local save. */ }
    finally { checking = false; }
  }
  setInterval(check, 120000);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', event => { if (event.persisted) check(); });
  check();
})();

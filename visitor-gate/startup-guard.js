(() => {
  let checking = false;
  // Inline in the HTML: this still runs if closing the site blocks all of the
  // external scripts between the homepage response and their first download.
  window.addEventListener('error', async event => {
    if (checking || event.target?.tagName !== 'SCRIPT') return;
    checking = true;
    try {
      const response = await fetch('/__access/status', { cache: 'no-store', credentials: 'same-origin' });
      if (response.ok && (await response.json()).open === false) location.replace('/?paused=1');
    } catch { /* Keep the original page when the network is briefly offline. */ }
    finally { checking = false; }
  }, true);
})();

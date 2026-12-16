// Reuse the Google Sites property only on public LinuxIntro pages.
(() => {
  const { hostname, pathname } = window.location;
  const pages = hostname === 'tstaerk.github.io' && pathname.startsWith('/linuxintro/');
  if (!pages && !['linuxintro.org', 'www.linuxintro.org'].includes(hostname)) return;

  const id = 'G-XKGGCC1RYP';
  if (document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) return;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', id);

  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(tag);
})();

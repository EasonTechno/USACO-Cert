const CERTIFICATE_FONTS = [
  '/fonts/cormorant-garamond-latin.woff2'
];

let requested = false;

export function preloadCertificateAssets() {
  if (requested || typeof document === 'undefined') return;
  requested = true;

  for (const href of CERTIFICATE_FONTS) {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.type = 'font/woff2';
    link.href = href;
    link.crossOrigin = 'anonymous';
    document.head.append(link);
  }

  const logo = document.createElement('link');
  logo.rel = 'preload';
  logo.as = 'image';
  logo.href = '/assets/usaco-logo.png';
  document.head.append(logo);
}

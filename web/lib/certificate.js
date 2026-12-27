import QRCode from 'qrcode';

export const FULL_SCORE = 1000;

export const DIVISION_PATHS = {
  Silver: { from: 'Bronze', to: 'Silver' },
  Gold: { from: 'Silver', to: 'Gold' },
  Platinum: { from: 'Gold', to: 'Platinum' }
};

export const DIVISION_OPTIONS = ['Silver', 'Gold', 'Platinum'];
export const CONTEST_OPTIONS = ['First Contest', 'Second Contest', 'Third Contest', 'US Open'];
export const SEASON_OPTIONS = ['2022-2023', '2023-2024', '2024-2025', '2025-2026', '2026-2027'];
export function monthOptions() {
  const options = [];
  for (let year = 2025; year <= 2027; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      const label = `${new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'long' })} ${year}`;
      options.push(label);
    }
  }
  return options;
}

export function divisionPath(division) {
  return DIVISION_PATHS[division] || { from: 'Bronze', to: division || 'Silver' };
}

export function isChampionEligible(division, score) {
  return (division === 'Gold' || division === 'Platinum') && Number(score) === FULL_SCORE;
}

export function certificateKindLabel(kind) {
  return kind === 'champion' ? '冠军证书' : '晋级证书';
}

export function normalizeVerifyCode(value) {
  return String(value || '').trim().toUpperCase();
}

export function verificationUrl(code) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/award?code=${encodeURIComponent(normalizeVerifyCode(code))}`;
}

const qrCache = new Map();

export function getVerificationQr(code) {
  const normalized = normalizeVerifyCode(code);
  if (!normalized) return Promise.resolve('');
  if (qrCache.has(normalized)) return qrCache.get(normalized);
  const pending = QRCode.toDataURL(verificationUrl(normalized), {
    width: 480,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#142033', light: '#00000000' }
  });
  qrCache.set(normalized, pending);
  return pending;
}

export async function waitForCertificateReady(element) {
  if (!element) throw new Error('证书尚未载入');
  await document.fonts.ready;
  const started = Date.now();
  while (element.dataset.qrReady !== 'true' && Date.now() - started < 5000) {
    await new Promise(resolve => setTimeout(resolve, 60));
  }
  await Promise.all(
    [...element.querySelectorAll('img')].map(image => (
      image.complete
        ? Promise.resolve()
        : new Promise(resolve => {
          image.addEventListener('load', resolve, { once: true });
          image.addEventListener('error', resolve, { once: true });
        })
    ))
  );
}

export async function renderCertificateCanvas(element) {
  if (!element) throw new Error('证书尚未载入');
  await waitForCertificateReady(element);
  const { default: html2canvas } = await import('html2canvas');
  const parent = element.parentElement;
  const previousTransform = parent?.style.transform || '';
  if (parent) parent.style.transform = 'none';

  try {
    return await html2canvas(element, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#fdfbf6',
      width: 794,
      height: 1123,
      windowWidth: 794,
      windowHeight: 1123
    });
  } finally {
    if (parent) parent.style.transform = previousTransform;
  }
}

function safeFilename(value) {
  return String(value || 'certificate').replace(/[^\w\u4e00-\u9fa5-]+/g, '_');
}

export async function downloadCertificatePng(element, filename) {
  const canvas = await renderCertificateCanvas(element);
  const link = document.createElement('a');
  link.download = `${safeFilename(filename)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function certificatePdfBlob(element, filename) {
  const canvas = await renderCertificateCanvas(element);
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297);
  return { blob: pdf.output('blob'), filename: `${safeFilename(filename)}.pdf` };
}

export async function downloadCertificatePdf(element, filename) {
  const { blob, filename: safeName } = await certificatePdfBlob(element, filename);
  const link = document.createElement('a');
  link.download = safeName;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function canvasToBlob(canvas) {
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

const TOKEN_KEY = 'usaco-admin-token';
const USER_TOKEN_KEY = 'usaco-user-token';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getUserToken() {
  return localStorage.getItem(USER_TOKEN_KEY) || '';
}

export function setUserToken(token) {
  if (token) localStorage.setItem(USER_TOKEN_KEY, token);
  else localStorage.removeItem(USER_TOKEN_KEY);
}

export async function api(path, options = {}) {
  const token = getToken();
  const userToken = getUserToken();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (userToken) headers.set('X-User-Token', userToken);

  const response = await fetch(path, { ...options, headers });
  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message = typeof payload === 'object' && payload?.message
      ? payload.message
      : `请求失败 (${response.status})`;
    throw new ApiError(message, response.status);
  }
  return payload;
}

export async function loadCertificateSet(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) throw new Error('请输入防伪码');

  const result = await api(`/api/verify/${encodeURIComponent(code)}`);
  if (!result.valid) throw new Error('防伪码无效，未找到对应证书');

  const primary = result.details;
  const entryKind = primary.kind === 'champion' ? 'champion' : 'advancement';
  let advancement = entryKind === 'advancement' ? primary : null;
  let champion = entryKind === 'champion' ? primary : null;
  const siblingCode = entryKind === 'champion'
    ? primary.parent_verify_code
    : primary.champion_verify_code;

  if (siblingCode) {
    try {
      const sibling = await api(`/api/verify/${encodeURIComponent(siblingCode)}?count=0`);
      if (sibling.valid) {
        if (sibling.details.kind === 'champion') champion = sibling.details;
        else advancement = sibling.details;
      }
    } catch {
      // The verified certificate remains usable if its linked certificate cannot be fetched.
    }
  }

  return { code, entryKind, advancement, champion };
}

export async function loadAward(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) throw new Error('请输入防伪码');
  const result = await api(`/api/award/${encodeURIComponent(code)}`);
  if (!result.valid) throw new Error('防伪码无效，未找到对应成绩记录');
  return result;
}

export async function loadAwardRank(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return null;
  return api(`/api/award/${encodeURIComponent(code)}/rank`);
}

export async function attachmentBlobUrl(filename) {
  const token = getToken();
  const response = await fetch(`/uploads/${encodeURIComponent(filename)}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) throw new Error('附件读取失败');
  return URL.createObjectURL(await response.blob());
}

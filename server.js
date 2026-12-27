const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
const PORT = Number(process.env.PORT) || 3002;
const BASE_DIR = process.env.USACO_BASE_DIR || __dirname;
const DIST_DIR = path.join(BASE_DIR, 'dist');
const DB_FILE = path.join(BASE_DIR, 'api', 'certs.json');
const SETTINGS_FILE = path.join(BASE_DIR, 'api', 'settings.json');
const UPLOAD_DIR = path.join(BASE_DIR, 'uploads');
const FULL_SCORE = 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;
const DIVISIONS = ['Silver', 'Gold', 'Platinum'];
const CONTESTS = ['First Contest', 'Second Contest', 'Third Contest', 'US Open'];
const DIVISION_ORDER = ['Bronze', 'Silver', 'Gold', 'Platinum'];
const sessions = new Map();
const loginAttempts = new Map();
const officialResultsCache = new Map();
const officialResultsFailures = new Map();
const officialResultsInflight = new Map();

const CONTEST_PERIODS = {
  'First Contest': 'dec',
  'Second Contest': 'jan',
  'Third Contest': 'feb',
  'US Open': 'open'
};

fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const extensionAllowed = /\.(jpe?g|png|gif|webp|pdf)$/.test(extension);
    const mimeAllowed = /^(image\/(jpeg|png|gif|webp)|application\/pdf)$/.test(file.mimetype);
    if (extensionAllowed && mimeAllowed) cb(null, true);
    else cb(new Error('仅支持图片和 PDF 文件'));
  }
});

function emptyDB() {
  return { certificates: [], applications: [], events: [], admins: [], users: [] };
}

function loadDB() {
  if (!fs.existsSync(DB_FILE)) return emptyDB();
  try {
    const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return {
      certificates: Array.isArray(db.certificates) ? db.certificates : [],
      applications: Array.isArray(db.applications) ? db.applications : [],
      events: Array.isArray(db.events) ? db.events : [],
      admins: Array.isArray(db.admins) ? db.admins : [],
      users: Array.isArray(db.users) ? db.users : []
    };
  } catch {
    return emptyDB();
  }
}

function saveDB(db) {
  const temporary = `${DB_FILE}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(db, null, 2));
  fs.renameSync(temporary, DB_FILE);
}

function loadSettings() {
  try {
    const parsed = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveSettings(settings) {
  const temporary = `${SETTINGS_FILE}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(settings, null, 2), { mode: 0o600 });
  fs.renameSync(temporary, SETTINGS_FILE);
  fs.chmodSync(SETTINGS_FILE, 0o600);
}

const db = loadDB();

function getToken(req) {
  const authorization = req.get('authorization') || '';
  if (authorization.toLowerCase().startsWith('bearer ')) {
    return authorization.slice(7).trim();
  }
  return String(req.body?.token || '').trim();
}

function pruneSessions() {
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }
}

function sessionOf(token) {
  pruneSessions();
  const session = token ? sessions.get(token) : null;
  return session && session.expiresAt > Date.now() ? session : null;
}

function isAdmin(token) {
  const session = sessionOf(token);
  return Boolean(session && session.role === 'admin');
}

function currentUser(req) {
  const token = req.get('x-user-token') || getToken(req);
  const session = sessionOf(token);
  if (!session || session.role !== 'user') return null;
  return db.users.find(user => user.id === session.userId) || null;
}

function requireUser(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ success: false, message: '请先登录账户' });
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  if (!isAdmin(getToken(req))) {
    return res.status(401).json({ success: false, message: '需要管理员权限' });
  }
  next();
}

function createSession(role = 'admin', userId = null) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  sessions.set(token, { expiresAt, role, userId });
  return { token, expiresAt };
}

function generateVerifyCode(certificates) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = 'USACO-';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    code += '-';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    code += '-';
    code += Date.now().toString(36).toUpperCase().slice(-4);
  } while (certificates.some(certificate => certificate.verify_code === code));
  return code;
}

function generateApplyCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = 'APPLY-';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  } while (db.applications.some(application => application.apply_code === code));
  return code;
}

function generateEventId() {
  return `EVT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function promotionFrom(division) {
  const index = DIVISION_ORDER.indexOf(division);
  return index > 0 ? DIVISION_ORDER[index - 1] : null;
}

function isChampionEligible(division, score) {
  return (division === 'Gold' || division === 'Platinum') && Number(score) === FULL_SCORE;
}

function nextDivision(division) {
  const index = DIVISION_ORDER.indexOf(division || 'Bronze');
  if (index < 0) return 'Silver';
  return DIVISION_ORDER[index + 1] || null;
}

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    nickname: user.nickname,
    graduation_year: user.graduation_year,
    division: user.division,
    next_division: nextDivision(user.division),
    created_at: user.created_at
  };
}

function advanceUserDivision(application) {
  const user = db.users.find(item => item.id === application.user_id);
  if (!user) return;
  if (nextDivision(user.division) !== application.division) return;
  user.division = application.division;
  user.updated_at = new Date().toISOString();
}

function validateCertificateInput(body) {
  const eventId = String(body.event_id || '').trim();
  const event = eventId ? db.events.find(item => item.id === eventId) : null;
  if (eventId && !event) return { error: '赛事档案不存在' };

  const name = String(body.name || '').trim();
  const school = String(body.school || '').trim();
  const division = String(body.division || '').trim();
  const contest = event ? event.contest : String(body.contest || '').trim();
  const season = event ? event.season : String(body.season || '').trim();
  const date = event ? event.date : String(body.date || '').trim();
  const certId = String(body.cert_id || '').trim();
  const cutoffText = String(body.cutoff ?? '').trim();
  const scoreText = String(body.score ?? '').trim();
  const rankText = String(body.rank ?? '').trim();
  const participantsText = String(body.participants ?? '').trim();
  if (!cutoffText || !scoreText) return { error: '请填写晋级分数线与选手分数' };
  const cutoff = Number(cutoffText);
  const score = Number(scoreText);
  const rank = rankText ? Number(rankText) : null;
  const participants = participantsText ? Number(participantsText) : null;

  if (!name || name.length > 80) return { error: '请填写有效姓名' };
  if (school.length > 120) return { error: '学校名称过长' };
  if (!DIVISIONS.includes(division)) return { error: '组别无效' };
  if (!CONTESTS.includes(contest) && !db.events.some(item => item.contest === contest)) {
    return { error: '比赛场次无效' };
  }
  if (!season || season.length > 20) return { error: '请选择有效赛季' };
  if (!date || date.length > 30) return { error: '请选择有效颁发月份' };
  if (!Number.isInteger(cutoff) || cutoff < 0 || cutoff > FULL_SCORE) return { error: '晋级分数线无效' };
  if (!Number.isInteger(score) || score < 0 || score > FULL_SCORE) return { error: '选手分数无效' };
  if (score < cutoff) return { error: '选手分数需不低于晋级分数线' };
  if (rank !== null && (!Number.isInteger(rank) || rank < 1)) return { error: '名次无效' };
  if (participants !== null && (!Number.isInteger(participants) || participants < 1)) {
    return { error: '参赛人数无效' };
  }
  if (rank !== null && participants !== null && rank > participants) {
    return { error: '名次不能大于参赛人数' };
  }
  if (certId.length > 60) return { error: '证书编号过长' };

  return {
    value: {
      name,
      school,
      division,
      contest,
      season,
      date,
      cutoff,
      score,
      rank,
      participants,
      cert_id: certId,
      event_id: event?.id || ''
    }
  };
}

function createCertificateRecord(input, kind, extra = {}) {
  const verifyCode = generateVerifyCode(db.certificates);
  const record = {
    verify_code: verifyCode,
    kind,
    name: input.name,
    school: input.school,
    division: input.division,
    division_from: promotionFrom(input.division),
    contest: input.contest,
    season: input.season,
    date: input.date,
    cutoff: input.cutoff,
    score: input.score,
    rank: input.rank ?? null,
    participants: input.participants ?? null,
    style: 'classic',
    event_id: input.event_id || '',
    cert_id: extra.cert_id || input.cert_id || verifyCode,
    created_at: new Date().toISOString(),
    verified_count: 0,
    revoked: false
  };
  if (extra.parent_verify_code) record.parent_verify_code = extra.parent_verify_code;
  db.certificates.push(record);
  return record;
}

function issueCertificates(input) {
  const advancement = createCertificateRecord(input, 'advancement', {
    cert_id: input.cert_id
  });

  let champion = null;
  if (isChampionEligible(input.division, input.score)) {
    champion = createCertificateRecord(input, 'champion', {
      cert_id: `${advancement.cert_id}-CHAMPION`,
      parent_verify_code: advancement.verify_code
    });
    advancement.champion_verify_code = champion.verify_code;
  }

  return { advancement, champion };
}

function findDuplicateCertificate(input) {
  if (input.cert_id) {
    const byId = db.certificates.find(certificate => certificate.cert_id === input.cert_id);
    if (byId) return byId;
  }
  return db.certificates.find(certificate => (
    (certificate.kind || 'advancement') !== 'champion'
    && !certificate.revoked
    && certificate.name === input.name
    && certificate.division === input.division
    && certificate.contest === input.contest
    && certificate.season === input.season
    && Number(certificate.score) === Number(input.score)
  )) || null;
}

function approveApplication(application, actor = 'admin') {
  const validated = validateCertificateInput(application);
  if (validated.error) return { error: validated.error };

  const duplicate = findDuplicateCertificate(validated.value);
  if (duplicate) return { error: `已存在相同成绩的证书 ${duplicate.verify_code}`, duplicate };

  const issued = issueCertificates(validated.value);
  application.status = 'approved';
  application.processed_at = new Date().toISOString();
  application.processed_by = actor;
  application.verify_code = issued.advancement.verify_code;
  application.champion_verify_code = issued.champion?.verify_code || null;
  advanceUserDivision(application);
  saveDB(db);
  return { issued };
}

function certificateSummaries({ advancement, champion }) {
  return [advancement, champion].filter(Boolean).map(certificate => ({
    kind: certificate.kind,
    verify_code: certificate.verify_code
  }));
}

function normalizeCertificate(certificate) {
  return {
    ...certificate,
    kind: certificate.kind || 'advancement',
    style: 'classic',
    revoked: Boolean(certificate.revoked),
    division_from: certificate.division_from || promotionFrom(certificate.division),
    division_to: certificate.division,
    score: Number(certificate.score),
    cutoff: Number(certificate.cutoff),
    rank: certificate.rank == null ? null : Number(certificate.rank),
    participants: certificate.participants == null ? null : Number(certificate.participants)
  };
}

function decodeHtml(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;?/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePersonName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '');
}

function officialResultsUrl(certificate) {
  const startYear = Number(String(certificate.season || '').slice(0, 4));
  const period = CONTEST_PERIODS[certificate.contest];
  if (!Number.isInteger(startYear) || !period) return '';
  // December falls in the season's starting year; January, February and US Open fall in the next year.
  const resultsYear = certificate.contest === 'First Contest' ? startYear : startYear + 1;
  return `https://usaco.org/current/data/${period}${String(resultsYear).slice(-2)}_${String(certificate.division).toLowerCase()}_results.html`;
}

function parseOfficialResults(html) {
  const entries = new Map();
  for (const section of html.split(/<h2>/i).slice(1)) {
    const heading = decodeHtml(section.split(/<\/h2>/i)[0]);
    if (/observer|non-certified/i.test(heading)) continue;
    const table = section.match(/<table[^>]*>([\s\S]*?)<\/table>/i)?.[1] || '';
    for (const row of table.split(/<\/tr>/i)) {
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(match => decodeHtml(match[1]));
      if (cells.length < 4) continue;
      const score = Number(cells[3].replace(/[^\d]/g, ''));
      if (!Number.isFinite(score) || !cells[2]) continue;
      const key = normalizePersonName(cells[2]);
      const existing = entries.get(key);
      if (!existing || score > existing.score) {
        entries.set(key, { country: cells[0], name: cells[2], score });
      }
    }
  }
  return [...entries.values()];
}

async function loadOfficialResults(url) {
  const cached = officialResultsCache.get(url);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.entries;
  const failedAt = officialResultsFailures.get(url);
  if (failedAt && Date.now() - failedAt < 2 * 60 * 1000) {
    throw new Error('Official results temporarily unavailable');
  }
  if (officialResultsInflight.has(url)) return officialResultsInflight.get(url);

  const task = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'user-agent': 'usaco-cert/1.0 (+https://cert.imnzak.cn)' }
      });
      if (!response.ok) throw new Error(`USACO results returned ${response.status}`);
      const entries = parseOfficialResults(await response.text());
      if (!entries.length) throw new Error('No result rows found');
      officialResultsCache.set(url, { at: Date.now(), entries });
      officialResultsFailures.delete(url);
      return entries;
    } catch (error) {
      officialResultsFailures.set(url, Date.now());
      throw error;
    } finally {
      clearTimeout(timer);
    }
  })();

  officialResultsInflight.set(url, task);
  try {
    return await task;
  } finally {
    officialResultsInflight.delete(url);
  }
}

async function resolveOfficialRank(certificate) {
  const url = officialResultsUrl(certificate);
  if (!url) return { available: false, matched: false };
  try {
    const entries = await loadOfficialResults(url);
    const target = entries.find(entry => normalizePersonName(entry.name) === normalizePersonName(certificate.name));
    if (!target) {
      return { available: true, matched: false, url, participants: entries.length };
    }
    const rank = entries.filter(entry => entry.score > target.score).length + 1;
    return {
      available: true,
      matched: true,
      url,
      rank,
      participants: entries.length,
      official_name: target.name,
      official_score: target.score
    };
  } catch {
    return { available: false, matched: false, url };
  }
}

const AI_REVIEW_MAX_IMAGES = 4;
const AI_REVIEW_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function aiReviewConfig() {
  const saved = loadSettings().ai || {};
  return {
    apiKey: saved.api_key || process.env.OPENAI_API_KEY || '',
    baseUrl: saved.base_url || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    model: saved.model || process.env.AI_REVIEW_MODEL || 'gpt-4o-mini'
  };
}

function aiChatEndpoint(baseUrl) {
  const base = String(baseUrl || '').replace(/\/+$/, '');
  return base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
}

function normalizeAiReview(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const decision = ['approve', 'manual', 'reject'].includes(source.decision) ? source.decision : 'manual';
  const confidence = Math.max(0, Math.min(1, Number(source.confidence) || 0));
  const text = (value, limit = 240) => String(value ?? '').trim().slice(0, limit);
  const extracted = source.extracted && typeof source.extracted === 'object' ? source.extracted : {};
  const checks = source.checks && typeof source.checks === 'object' ? source.checks : {};
  const cleanChecks = {};
  for (const key of ['division_matches', 'score_matches', 'evidence_complete']) {
    cleanChecks[key] = typeof checks[key] === 'boolean' ? checks[key] : null;
  }
  return {
    decision,
    confidence,
    summary: text(source.summary, 900),
    issues: Array.isArray(source.issues) ? source.issues.slice(0, 8).map(item => text(item, 200)) : [],
    extracted: {
      division: text(extracted.division, 30),
      score: Number.isFinite(Number(extracted.score)) ? Number(extracted.score) : null
    },
    checks: cleanChecks
  };
}

async function runAiReview(application) {
  const { apiKey, baseUrl, model } = aiReviewConfig();
  if (!apiKey) {
    const error = new Error('未配置 AI 审核密钥');
    error.status = 503;
    throw error;
  }

  const images = [];
  const skipped = [];
  for (const file of application.attachments || []) {
    const mime = String(file.mimetype || '');
    if (!mime.startsWith('image/')) {
      skipped.push(`${file.originalname || file.filename}（非图片）`);
      continue;
    }
    if (Number(file.size) > AI_REVIEW_MAX_IMAGE_BYTES) {
      skipped.push(`${file.originalname || file.filename}（超过 5MB）`);
      continue;
    }
    if (images.length >= AI_REVIEW_MAX_IMAGES) {
      skipped.push(`${file.originalname || file.filename}（超出 4 张上限）`);
      continue;
    }
    const filePath = path.join(UPLOAD_DIR, path.basename(file.filename || ''));
    if (!fs.existsSync(filePath)) {
      skipped.push(`${file.originalname || file.filename}（文件缺失）`);
      continue;
    }
    images.push({
      dataUrl: `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`,
      name: file.originalname || file.filename
    });
  }

  if (!images.length) {
    const error = new Error('没有可用于 AI 审核的图片凭证');
    error.status = 400;
    throw error;
  }

  const prompt = `你是 USACO 证书申请的审核助手。只需核对两件事：
1. 图片里显示的组别是否等于申请组别 ${application.division}
2. 图片里显示的分数是否等于申请分数 ${application.score}

其他信息（姓名、学校、赛事、赛季、晋级线）不用核对，不要因为对不上就给出负面结论。
只依据所附图片，不要补全图片中没有的信息，不要推测。
${skipped.length ? `以下附件未发送给模型：${skipped.join('；')}。` : ''}

只输出 JSON，不要 Markdown：
{
  "decision": "approve | manual | reject",
  "confidence": 0.0,
  "extracted": {"division": "", "score": null},
  "checks": {"division_matches": null, "score_matches": null, "evidence_complete": null},
  "issues": [],
  "summary": "用中文写 1-2 句结论"
}
decision 规则：组别和分数都能在图片中清楚读出且与申请一致时用 approve；图片明确显示不同的组别或不同的分数时用 reject；图片看不清、被裁切、没有分数或无法判断时用 manual。`;

  const body = {
    model,
    temperature: 0,
    max_tokens: 900,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: '你只做证据核对，输出严格 JSON。不要给出录取、升学或官方认证结论。' },
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          ...images.map(image => ({ type: 'image_url', image_url: { url: image.dataUrl } }))
        ]
      }
    ]
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(aiChatEndpoint(baseUrl), {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(body)
    });
    if (!response.ok) {
      const error = new Error(response.status === 401 ? 'AI 审核密钥无效' : 'AI 审核服务暂时不可用');
      error.status = 502;
      throw error;
    }
    const payload = await response.json();
    const content = payload.choices?.[0]?.message?.content || '';
    const jsonText = String(content).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const review = normalizeAiReview(JSON.parse(jsonText));
    return {
      review: {
        ...review,
        model,
        images_used: images.length,
        skipped,
        reviewed_at: new Date().toISOString()
      }
    };
  } finally {
    clearTimeout(timer);
  }
}

function cleanupUploads(files) {
  for (const file of files || []) {
    fs.rm(file.path, { force: true }, () => {});
  }
}

async function autoReviewApplication(application) {
  try {
    const { review } = await runAiReview(application);
    application.ai_review = review;
    if (review.decision === 'approve') {
      const official = await resolveOfficialRank(application);
      if (!official.matched || Number(official.official_score) !== Number(application.score)) {
        application.status = 'manual';
        application.ai_error = '未在官方成绩中匹配到该成绩，需人工复核';
        saveDB(db);
        return;
      }
      if (isChampionEligible(application.division, application.score)) {
        application.status = 'manual';
        application.ai_error = '满分冠军证书需人工复核';
        saveDB(db);
        return;
      }
      const result = approveApplication(application, 'ai');
      if (result.error) {
        application.status = 'manual';
        application.ai_error = result.error;
        saveDB(db);
      }
      return;
    }
    if (review.decision === 'reject') {
      application.status = 'rejected';
      application.processed_at = new Date().toISOString();
      application.processed_by = 'ai';
      application.reject_reason = review.summary || 'AI 审核：材料与申请信息不一致';
    } else {
      application.status = 'manual';
    }
    saveDB(db);
  } catch (error) {
    application.status = 'manual';
    application.ai_error = error.message || 'AI 审核未完成';
    saveDB(db);
  }
}

app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.post('/api/login', (req, res) => {
  const ip = `admin:${req.ip || 'unknown'}`;
  const attempt = loginAttempts.get(ip);
  const now = Date.now();
  if (attempt && now - attempt.start > LOGIN_WINDOW_MS) loginAttempts.delete(ip);
  const current = loginAttempts.get(ip);
  if (current && current.count >= LOGIN_MAX_ATTEMPTS) {
    return res.status(429).json({ success: false, message: '尝试次数过多，请十分钟后再试' });
  }
  loginAttempts.set(ip, current
    ? { ...current, count: current.count + 1 }
    : { start: now, count: 1 });

  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  const admin = db.admins.find(item => item.username === username);
  if (!admin) return res.status(401).json({ success: false, message: '用户名或密码错误' });

  bcrypt.compare(password, admin.password, (error, matches) => {
    if (error || !matches) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }
    loginAttempts.delete(ip);
    const session = createSession();
    res.json({ success: true, token: session.token, expires_at: session.expiresAt });
  });
});

app.post('/api/logout', (req, res) => {
  sessions.delete(getToken(req));
  sessions.delete(String(req.get('x-user-token') || ''));
  res.json({ success: true });
});

app.get('/api/events', (req, res) => {
  const events = db.events
    .slice()
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .map(event => ({ ...event }));
  res.json({ success: true, events });
});

app.post('/api/events', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const contest = String(req.body?.contest || '').trim();
  const season = String(req.body?.season || '').trim();
  const date = String(req.body?.date || '').trim();
  if (!name || name.length > 80) return res.status(400).json({ success: false, message: '请填写赛事名称' });
  if (!CONTESTS.includes(contest)) return res.status(400).json({ success: false, message: '比赛场次无效' });
  if (!/^\d{4}-\d{4}$/.test(season)) return res.status(400).json({ success: false, message: '赛季格式应为 2025-2026' });
  if (!date || date.length > 30) return res.status(400).json({ success: false, message: '请选择颁发月份' });

  const duplicate = db.events.find(event => (
    event.contest === contest && event.season === season && event.date === date
  ));
  if (duplicate) return res.status(409).json({ success: false, message: '该赛事档案已存在' });

  const event = {
    id: generateEventId(),
    name,
    contest,
    season,
    date,
    created_at: new Date().toISOString()
  };
  db.events.push(event);
  saveDB(db);
  res.json({ success: true, event });
});

app.delete('/api/events/:id', requireAdmin, (req, res) => {
  const id = String(req.params.id || '');
  const index = db.events.findIndex(event => event.id === id);
  if (index === -1) return res.status(404).json({ success: false, message: '赛事档案不存在' });
  const used = db.certificates.some(certificate => certificate.event_id === id)
    || db.applications.some(application => application.event_id === id);
  if (used) return res.status(409).json({ success: false, message: '赛事档案已被证书引用，不能删除' });
  db.events.splice(index, 1);
  saveDB(db);
  res.json({ success: true });
});

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,32}$/;

app.post('/api/user/register', async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim().slice(0, 40);
  const nickname = String(req.body?.nickname || '').trim().slice(0, 30);
  const graduationYear = Number(req.body?.graduation_year);

  if (!USERNAME_PATTERN.test(username)) {
    return res.status(400).json({ success: false, message: '用户名需为 3–32 位字母、数字、下划线、点或连字符' });
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ success: false, message: '密码需为 8–72 位' });
  }
  if (!name) return res.status(400).json({ success: false, message: '请填写姓名' });
  if (!Number.isInteger(graduationYear) || graduationYear < 2020 || graduationYear > 2040) {
    return res.status(400).json({ success: false, message: '请填写有效的毕业年份' });
  }
  if (db.users.some(user => user.username.toLowerCase() === username.toLowerCase())) {
    return res.status(409).json({ success: false, message: '该用户名已被注册' });
  }

  const user = {
    id: `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    username,
    password: await bcrypt.hash(password, 10),
    name,
    nickname,
    graduation_year: graduationYear,
    division: 'Bronze',
    created_at: new Date().toISOString()
  };
  db.users.push(user);
  saveDB(db);
  const session = createSession('user', user.id);
  res.json({ success: true, token: session.token, expires_at: session.expiresAt, user: publicUser(user) });
});

app.post('/api/user/login', (req, res) => {
  const key = `user:${req.ip || 'unknown'}`;
  const now = Date.now();
  const attempt = loginAttempts.get(key);
  if (attempt && now - attempt.start > LOGIN_WINDOW_MS) loginAttempts.delete(key);
  const current = loginAttempts.get(key);
  if (current && current.count >= LOGIN_MAX_ATTEMPTS) {
    return res.status(429).json({ success: false, message: '尝试次数过多，请十分钟后再试' });
  }
  loginAttempts.set(key, current ? { ...current, count: current.count + 1 } : { start: now, count: 1 });

  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  const user = db.users.find(item => item.username.toLowerCase() === username.toLowerCase());
  if (!user) return res.status(401).json({ success: false, message: '用户名或密码错误' });

  bcrypt.compare(password, user.password, (error, matches) => {
    if (error || !matches) return res.status(401).json({ success: false, message: '用户名或密码错误' });
    loginAttempts.delete(key);
    const session = createSession('user', user.id);
    res.json({ success: true, token: session.token, expires_at: session.expiresAt, user: publicUser(user) });
  });
});

app.get('/api/user/me', requireUser, (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
});

app.get('/api/user/applications', requireUser, (req, res) => {
  const applications = db.applications
    .filter(application => application.user_id === req.user.id)
    .slice()
    .reverse()
    .map(application => ({
      apply_code: application.apply_code,
      name: application.name,
      contest: application.contest,
      season: application.season,
      division: application.division,
      score: application.score,
      cutoff: application.cutoff,
      status: application.status,
      ai_review: application.ai_review
        ? {
          decision: application.ai_review.decision,
          confidence: application.ai_review.confidence,
          summary: application.ai_review.summary
        }
        : null,
      ai_error: application.ai_error || '',
      reject_reason: application.reject_reason || '',
      verify_code: application.verify_code,
      champion_verify_code: application.champion_verify_code,
      created_at: application.created_at,
      processed_at: application.processed_at
    }));
  res.json({ success: true, applications, user: publicUser(req.user) });
});

app.post('/api/user/applications', requireUser, upload.array('attachments', 5), (req, res) => {
  const user = req.user;
  const division = nextDivision(user.division);
  if (!division) {
    cleanupUploads(req.files);
    return res.status(400).json({ success: false, message: '当前已是 Platinum，没有更高的组别可以申请' });
  }
  if (db.applications.some(item => item.user_id === user.id && ['pending', 'manual'].includes(item.status))) {
    cleanupUploads(req.files);
    return res.status(409).json({ success: false, message: '已有一条待处理的申请，请等待审核结果' });
  }
  if (!req.files || !req.files.length) {
    cleanupUploads(req.files);
    return res.status(400).json({ success: false, message: '请至少上传一张成绩截图作为凭证' });
  }

  const validated = validateCertificateInput({
    ...req.body,
    name: user.name,
    division,
    rank: '',
    participants: '',
    cert_id: ''
  });
  if (validated.error) {
    cleanupUploads(req.files);
    return res.json({ success: false, message: validated.error });
  }

  const attachments = (req.files || []).map(file => ({
    filename: file.filename,
    originalname: file.originalname,
    size: file.size,
    mimetype: file.mimetype,
    path: `/uploads/${file.filename}`
  }));

  const application = {
    apply_code: generateApplyCode(),
    ...validated.value,
    school: String(req.body?.school || '').trim().slice(0, 60),
    user_id: user.id,
    username: user.username,
    nickname: user.nickname,
    graduation_year: user.graduation_year,
    attachments,
    status: 'pending',
    created_at: new Date().toISOString(),
    processed_at: null,
    processed_by: null,
    verify_code: null,
    champion_verify_code: null
  };
  db.applications.push(application);
  saveDB(db);
  res.json({ success: true, application: { apply_code: application.apply_code, status: application.status } });

  setImmediate(() => { autoReviewApplication(application); });
});

app.get('/api/applications', requireAdmin, (req, res) => {
  res.json({ success: true, applications: db.applications.slice(-100).reverse() });
});

function publicAiSettings() {
  const { apiKey, baseUrl, model } = aiReviewConfig();
  const saved = loadSettings().ai || {};
  return {
    configured: Boolean(apiKey),
    key_hint: apiKey ? `••••${apiKey.slice(-4)}` : '',
    base_url: baseUrl,
    model,
    source: saved.api_key ? 'dashboard' : (process.env.OPENAI_API_KEY ? 'env' : 'none')
  };
}

app.get('/api/admin/ai-settings', requireAdmin, (req, res) => {
  res.json({ success: true, settings: publicAiSettings() });
});

app.put('/api/admin/ai-settings', requireAdmin, (req, res) => {
  const body = req.body || {};
  const settings = loadSettings();
  const ai = { ...(settings.ai || {}) };

  if (body.clear_key === true) delete ai.api_key;
  if (typeof body.api_key === 'string' && body.api_key.trim()) {
    const key = body.api_key.trim();
    if (key.length > 400) return res.status(400).json({ success: false, message: 'API Key 过长' });
    ai.api_key = key;
  }

  if (typeof body.base_url === 'string') {
    const baseUrl = body.base_url.trim().replace(/\/+$/, '');
    if (baseUrl && !/^https?:\/\/\S+$/i.test(baseUrl)) {
      return res.status(400).json({ success: false, message: '接口地址需以 http:// 或 https:// 开头' });
    }
    if (baseUrl) ai.base_url = baseUrl;
    else delete ai.base_url;
  }

  if (typeof body.model === 'string') {
    const model = body.model.trim();
    if (model.length > 80) return res.status(400).json({ success: false, message: '模型名过长' });
    if (model) ai.model = model;
    else delete ai.model;
  }

  settings.ai = ai;
  saveSettings(settings);
  res.json({ success: true, settings: publicAiSettings() });
});

app.post('/api/applications/:code/ai-review', requireAdmin, async (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const application = db.applications.find(item => item.apply_code === code);
  if (!application) return res.status(404).json({ success: false, message: '申请不存在' });
  if (!['pending', 'manual'].includes(application.status)) {
    return res.status(409).json({ success: false, message: '该申请已处理，不能重新预审' });
  }
  try {
    const { review } = await runAiReview(application);
    application.ai_review = review;
    saveDB(db);
    res.json({ success: true, review });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'AI 审核失败'
    });
  }
});

app.post('/api/applications/:code/approve', requireAdmin, (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const application = db.applications.find(item => item.apply_code === code);
  if (!application) return res.json({ success: false, message: '申请不存在' });
  if (!['pending', 'manual'].includes(application.status)) {
    return res.json({ success: false, message: '申请状态不正确' });
  }

  const result = approveApplication(application, 'admin');
  if (result.error) {
    if (result.duplicate) {
      return res.status(409).json({
        success: false,
        message: result.error,
        verify_code: result.duplicate.verify_code
      });
    }
    return res.json({ success: false, message: result.error });
  }

  res.json({
    success: true,
    verify_code: result.issued.advancement.verify_code,
    champion_verify_code: result.issued.champion?.verify_code || null,
    certificates: certificateSummaries(result.issued),
    application
  });
});

app.post('/api/applications/:code/reject', requireAdmin, (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const application = db.applications.find(item => item.apply_code === code);
  if (!application) return res.json({ success: false, message: '申请不存在' });
  if (!['pending', 'manual'].includes(application.status)) {
    return res.json({ success: false, message: '申请状态不正确' });
  }

  application.status = 'rejected';
  application.processed_at = new Date().toISOString();
  application.processed_by = 'admin';
  application.reject_reason = String(req.body?.reason || '').trim().slice(0, 300) || '审核未通过';
  saveDB(db);
  res.json({ success: true, application });
});

app.post('/api/certificate', requireAdmin, (req, res) => {
  const validated = validateCertificateInput(req.body || {});
  if (validated.error) return res.json({ success: false, message: validated.error });

  const duplicate = findDuplicateCertificate(validated.value);
  if (duplicate) {
    return res.status(409).json({
      success: false,
      message: `已存在相同成绩的证书 ${duplicate.verify_code}`,
      verify_code: duplicate.verify_code
    });
  }

  const issued = issueCertificates(validated.value);
  saveDB(db);
  res.json({
    success: true,
    verify_code: issued.advancement.verify_code,
    champion_verify_code: issued.champion?.verify_code || null,
    certificates: certificateSummaries(issued)
  });
});

app.post('/api/bulk-issue', requireAdmin, (req, res) => {
  const records = Array.isArray(req.body?.records) ? req.body.records : null;
  if (!records || records.length === 0) {
    return res.status(400).json({ success: false, message: '没有可导入的记录' });
  }
  if (records.length > 200) {
    return res.status(400).json({ success: false, message: '单次最多导入 200 条记录' });
  }

  let created = 0;
  let skipped = 0;
  let champions = 0;
  const errors = [];
  const results = [];
  const batchKeys = new Set();

  records.forEach((row, index) => {
    const rowNumber = index + 1;
    const validated = validateCertificateInput(row);
    if (validated.error) {
      errors.push({ row: rowNumber, name: String(row.name || ''), message: validated.error });
      return;
    }
    const input = validated.value;
    const batchKey = input.cert_id
      ? `id:${input.cert_id}`
      : [
        input.name,
        input.division,
        input.contest,
        input.season,
        String(input.score)
      ].join('|').toLowerCase();
    const duplicate = input.cert_id
      ? db.certificates.some(certificate => certificate.cert_id === input.cert_id)
      : db.certificates.some(certificate => (
        certificate.kind !== 'champion'
        && certificate.name === input.name
        && certificate.division === input.division
        && certificate.contest === input.contest
        && certificate.season === input.season
        && Number(certificate.score) === input.score
        && !certificate.revoked
      ));
    if (duplicate || batchKeys.has(batchKey)) {
      skipped += 1;
      results.push({ row: rowNumber, name: input.name, status: 'skipped', message: '重复证书' });
      return;
    }
    batchKeys.add(batchKey);

    const issued = issueCertificates(input);
    created += 1;
    if (issued.champion) champions += 1;
    results.push({
      row: rowNumber,
      name: input.name,
      status: 'created',
      verify_code: issued.advancement.verify_code,
      champion_verify_code: issued.champion?.verify_code || null
    });
  });

  if (created > 0) saveDB(db);
  res.json({
    success: true,
    summary: { created, skipped, champions, errors: errors.length },
    errors,
    results
  });
});

app.get('/api/verify/:code', (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const certificate = db.certificates.find(item => item.verify_code === code);
  if (!certificate) return res.json({ valid: false });

  if (String(req.query.count || '') !== '0') {
    certificate.verified_count = Number(certificate.verified_count || 0) + 1;
    saveDB(db);
  }
  res.json({
    valid: true,
    revoked: Boolean(certificate.revoked),
    details: normalizeCertificate(certificate)
  });
});

app.get('/api/award/:code', async (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const certificate = db.certificates.find(item => item.verify_code === code);
  if (!certificate) return res.json({ valid: false });

  const siblingCode = certificate.kind === 'champion'
    ? certificate.parent_verify_code
    : certificate.champion_verify_code;
  const sibling = siblingCode
    ? db.certificates.find(item => item.verify_code === siblingCode)
    : null;
  const advancement = certificate.kind === 'champion' ? sibling : certificate;
  const champion = certificate.kind === 'champion' ? certificate : sibling;

  res.json({
    valid: true,
    revoked: Boolean(certificate.revoked),
    advancement: advancement ? normalizeCertificate(advancement) : null,
    champion: champion ? normalizeCertificate(champion) : null
  });
});

app.get('/api/award/:code/rank', async (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const certificate = db.certificates.find(item => item.verify_code === code);
  if (!certificate) return res.json({ success: false, rank: { available: false, matched: false } });
  const siblingCode = certificate.kind === 'champion'
    ? certificate.parent_verify_code
    : certificate.champion_verify_code;
  const sibling = siblingCode
    ? db.certificates.find(item => item.verify_code === siblingCode)
    : null;
  const champion = certificate.kind === 'champion' ? certificate : sibling;
  const rankingCertificate = certificate.kind === 'champion' ? sibling || certificate : certificate;
  const [rank, official] = await Promise.all([
    resolveOfficialRank(rankingCertificate),
    champion ? resolveOfficialRank(champion) : Promise.resolve(null)
  ]);
  let championOfficial = null;
  if (champion && official) {
    championOfficial = {
      available: Boolean(official.available),
      matched: Boolean(official.matched && Number(official.official_score) === 1000),
      name: official.official_name || '',
      score: official.official_score ?? null,
      url: official.url || ''
    };
  }
  res.json({ success: true, rank, champion_official: championOfficial });
});

app.get('/api/rank-lookup', requireAdmin, async (req, res) => {
  const name = String(req.query.name || '').trim();
  const season = String(req.query.season || '').trim();
  const contest = String(req.query.contest || '').trim();
  const division = String(req.query.division || '').trim();
  if (!name || !DIVISIONS.includes(division) || !CONTEST_PERIODS[contest]) {
    return res.status(400).json({ success: false, message: '姓名、赛季、场次与组别不完整' });
  }
  const rank = await resolveOfficialRank({ name, season, contest, division });
  res.json({ success: true, rank });
});

app.get('/api/certificates', requireAdmin, (req, res) => {
  res.json({
    success: true,
    certificates: db.certificates.slice(-200).reverse().map(normalizeCertificate)
  });
});

app.delete('/api/applications/:code', requireAdmin, (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const index = db.applications.findIndex(item => item.apply_code === code);
  if (index === -1) return res.json({ success: false, message: '申请不存在' });
  const [application] = db.applications.splice(index, 1);
  cleanupUploads((application.attachments || []).map(file => ({
    path: path.join(UPLOAD_DIR, path.basename(file.filename || ''))
  })));
  saveDB(db);
  res.json({ success: true });
});

app.delete('/api/certificates/:code', requireAdmin, (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const certificate = db.certificates.find(item => item.verify_code === code);
  if (!certificate) return res.json({ success: false, message: '证书不存在' });
  return res.status(409).json({ success: false, message: '证书不能删除，请使用撤销' });
});

function setCertificateRevoked(certificate, revoked, reason) {
  certificate.revoked = revoked;
  certificate.revoked_at = revoked ? new Date().toISOString() : null;
  certificate.revoke_reason = revoked ? String(reason || '').trim().slice(0, 300) || '管理员撤销' : '';
}

app.post('/api/certificates/:code/revoke', requireAdmin, (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const certificate = db.certificates.find(item => item.verify_code === code);
  if (!certificate) return res.status(404).json({ success: false, message: '证书不存在' });

  const reason = String(req.body?.reason || '').trim();
  setCertificateRevoked(certificate, true, reason);
  if (certificate.kind !== 'champion' && certificate.champion_verify_code) {
    const champion = db.certificates.find(item => item.verify_code === certificate.champion_verify_code);
    if (champion) setCertificateRevoked(champion, true, reason);
  }
  saveDB(db);
  res.json({ success: true, certificate: normalizeCertificate(certificate) });
});

app.post('/api/certificates/:code/restore', requireAdmin, (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const certificate = db.certificates.find(item => item.verify_code === code);
  if (!certificate) return res.status(404).json({ success: false, message: '证书不存在' });

  setCertificateRevoked(certificate, false);
  if (certificate.kind !== 'champion' && certificate.champion_verify_code) {
    const champion = db.certificates.find(item => item.verify_code === certificate.champion_verify_code);
    if (champion) setCertificateRevoked(champion, false);
  }
  if (certificate.kind === 'champion' && certificate.parent_verify_code) {
    const parent = db.certificates.find(item => item.verify_code === certificate.parent_verify_code);
    if (parent) setCertificateRevoked(parent, false);
  }
  saveDB(db);
  res.json({ success: true, certificate: normalizeCertificate(certificate) });
});

app.get('/uploads/:filename', requireAdmin, (req, res) => {
  const filename = path.basename(String(req.params.filename || ''));
  const filePath = path.join(UPLOAD_DIR, filename);
  if (!filename || !fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: '文件不存在' });
  }
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.sendFile(filePath);
});

app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: '接口不存在' });
});

app.use('/uploads', (req, res) => {
  res.status(404).json({ success: false, message: '文件不存在' });
});

app.use(express.static(DIST_DIR, {
  index: 'index.html',
  maxAge: '1h',
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('index.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
    if (filePath.endsWith('sw.js')) {
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Service-Worker-Allowed', '/');
    }
    if (filePath.endsWith('.webmanifest')) {
      res.setHeader('Content-Type', 'application/manifest+json');
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
  }
}));

app.get('*', (req, res) => {
  const indexFile = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexFile)) {
    return res.status(503).send('Frontend is not built. Run npm run build first.');
  }
  if (/\.[a-z0-9]+$/i.test(req.path)) {
    return res.status(404).send('Not found');
  }
  res.sendFile(indexFile);
});

async function seedAdminFromEnvironment() {
  const username = String(process.env.USACO_ADMIN_USER || '').trim();
  const password = String(process.env.USACO_ADMIN_PASSWORD || '');
  if (!username || !password) return;
  if (db.admins.some(admin => admin.username === username)) return;
  db.admins.push({ username, password: await bcrypt.hash(password, 10) });
  saveDB(db);
}

seedAdminFromEnvironment()
  .catch(error => console.error('Admin bootstrap failed:', error))
  .finally(() => {
    app.listen(PORT, () => console.log(`USACO Cert running on port ${PORT}`));
  });

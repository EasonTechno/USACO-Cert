import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FileInput } from '@astryxdesign/core/FileInput';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import {
  Table,
  TableSelectionToolbar,
  pixel,
  proportional,
  useTableSelection,
  useTableSelectionState,
  useTableSortable,
  useTableSortableState
} from '@astryxdesign/core/Table';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import JSZip from 'jszip';
import Papa from 'papaparse';
import {
  Ban,
  CalendarDays,
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  Info,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X
} from 'lucide-react';
import { api, attachmentBlobUrl, getToken, setToken } from '../lib/api.js';
import {
  CONTEST_OPTIONS,
  DIVISION_OPTIONS,
  FULL_SCORE,
  SEASON_OPTIONS,
  canvasToBlob,
  certificateKindLabel,
  certificatePdfBlob,
  divisionPath,
  isChampionEligible,
  monthOptions,
  renderCertificateCanvas,
  verificationUrl
} from '../lib/certificate.js';
import CertificateDocument from '../components/CertificateDocument.jsx';

const TABS = ['overview', 'applications', 'issue', 'bulk', 'certificates', 'events', 'ai'];
const ALL = 'all';
const EMPTY_FORM = {
  name: '',
  school: '',
  division: 'Silver',
  contest: 'US Open',
  season: '2025-2026',
  date: 'June 2026',
  event_id: '',
  cutoff: '',
  score: '',
  rank: '',
  participants: '',
  cert_id: ''
};
const EMPTY_EVENT = {
  name: '',
  contest: 'US Open',
  season: '2025-2026',
  date: 'June 2026'
};

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false });
}

function statusBadge(status) {
  if (status === 'approved') return <Badge variant="success" label="已通过" />;
  if (status === 'rejected') return <Badge variant="error" label="未通过" />;
  if (status === 'manual') return <Badge variant="warning" label="待人工复核" />;
  return <Badge variant="blue" label="AI 审核中" />;
}

const AI_DECISIONS = {
  approve: { label: '建议通过', variant: 'success' },
  manual: { label: '需人工判断', variant: 'warning' },
  reject: { label: '发现疑点', variant: 'error' }
};

const AI_CHECKS = {
  division_matches: '组别一致',
  score_matches: '分数一致',
  evidence_complete: '材料可读'
};

function kindBadge(kind) {
  return kind === 'champion'
    ? <Badge variant="yellow" label="冠军" icon={<Crown size={11} />} />
    : <Badge variant="blue" label="晋级" />;
}

function revokedBadge(revoked) {
  return revoked
    ? <Badge variant="error" label="已撤销" />
    : <Badge variant="success" label="有效" />;
}

function searchMatch(query, ...values) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return true;
  return values.some(value => String(value || '').toLowerCase().includes(needle));
}

function readSort(params, keyName, directionName, fallback) {
  const key = params.get(keyName);
  if (!key) return fallback;
  const direction = params.get(directionName) === 'descending' ? 'descending' : 'ascending';
  return [{ sortKey: key, direction }];
}

function downloadBlob(blob, filename) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function certificateFilename(certificate) {
  const kind = certificate.kind === 'champion' ? 'Champion' : 'Advancement';
  return `${certificate.name}-${kind}-${certificate.verify_code}`.replace(/[^\w\u4e00-\u9fa5-]+/g, '_');
}

function AttachmentList({ attachments }) {
  const [urls, setUrls] = useState({});

  useEffect(() => {
    let active = true;
    const created = [];
    Promise.all((attachments || []).map(async file => {
      try {
        const url = await attachmentBlobUrl(file.filename);
        created.push(url);
        return [file.filename, url];
      } catch {
        return [file.filename, ''];
      }
    })).then(entries => {
      if (active) setUrls(Object.fromEntries(entries));
    });
    return () => {
      active = false;
      created.forEach(url => URL.revokeObjectURL(url));
    };
  }, [attachments]);

  if (!attachments?.length) return <span className="muted">暂无附件</span>;
  return (
    <div className="admin-attachments">
      {attachments.map(file => {
        const isImage = String(file.mimetype || '').startsWith('image/');
        const url = urls[file.filename];
        if (!url) return <span className="attachment-file" key={file.filename}><FileText size={18} /><span>{file.originalname}</span></span>;
        return isImage ? (
          <Link key={file.filename} href={url} target="_blank" rel="noreferrer">
            <img src={url} alt={file.originalname} />
            <span>{file.originalname}</span>
          </Link>
        ) : (
          <Link className="attachment-file" key={file.filename} href={url} target="_blank" rel="noreferrer">
            <FileText size={18} />
            <span>{file.originalname}</span>
          </Link>
        );
      })}
    </div>
  );
}

function DetailRow({ label, children }) {
  return (
    <div className="admin-detail-row">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

function IssuedCodes({ verifyCode, championVerifyCode, navigate, toast }) {
  const copy = async code => {
    await navigator.clipboard.writeText(code);
    toast({ body: '防伪码已复制', type: 'success' });
  };

  return (
    <div className="admin-codes">
      {verifyCode && (
        <div>
          <Badge variant="blue" label="晋级证书" />
          <strong>{verifyCode}</strong>
          <Button label="复制" variant="ghost" size="sm" icon={<Copy size={13} />} onClick={() => copy(verifyCode)} />
          <Button label="查看" variant="secondary" size="sm" onClick={() => navigate('verify', { code: verifyCode })} />
        </div>
      )}
      {championVerifyCode && (
        <div className="is-champion">
          <Badge variant="yellow" label="冠军证书" icon={<Crown size={11} />} />
          <strong>{championVerifyCode}</strong>
          <Button label="复制" variant="ghost" size="sm" icon={<Copy size={13} />} onClick={() => copy(championVerifyCode)} />
          <Button label="查看" variant="primary" size="sm" onClick={() => navigate('verify', { code: championVerifyCode })} />
        </div>
      )}
    </div>
  );
}

function readCsvText(file) {
  return file.arrayBuffer().then(buffer => {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      try {
        return new TextDecoder('gbk').decode(buffer);
      } catch {
        return new TextDecoder().decode(buffer);
      }
    }
  });
}

function csvField(row, ...names) {
  for (const name of names) {
    const value = row[name];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim();
    }
  }
  return '';
}

function normalizeDivision(value) {
  const text = String(value || '').trim().toLowerCase();
  if (text === 'silver' || text === '银') return 'Silver';
  if (text === 'gold' || text === '金') return 'Gold';
  if (text === 'platinum' || text === '铂金') return 'Platinum';
  return '';
}

function duplicateKey(data) {
  return [
    data.name,
    data.division,
    data.contest,
    data.season,
    String(data.score)
  ].join('|').toLowerCase();
}

function validateBulkRow(row, index, events, certificates, seenKeys) {
  const name = csvField(row, '姓名', 'name', 'Name');
  if (!name) return { row: index + 2, status: 'error', message: '缺少姓名', data: row };

  const eventId = csvField(row, '赛事ID', '赛事档案ID', 'event_id', 'Event ID');
  const event = eventId ? events.find(item => item.id === eventId) : null;
  if (eventId && !event) {
    return { row: index + 2, status: 'error', message: `赛事档案 ${eventId} 不存在`, data: row };
  }

  const division = normalizeDivision(csvField(row, '组别', 'division', 'Division'));
  if (!division) return { row: index + 2, status: 'error', message: '组别无效', data: row };

  const contest = event?.contest || csvField(row, '赛事', '场次', 'contest', 'Contest');
  if (!CONTEST_OPTIONS.includes(contest) && !events.some(item => item.contest === contest)) {
    return { row: index + 2, status: 'error', message: '赛事场次无效', data: row };
  }
  const season = event?.season || csvField(row, '赛季', 'season', 'Season');
  const date = event?.date || csvField(row, '颁发月份', '月份', 'date', 'Date');
  if (!season) return { row: index + 2, status: 'error', message: '缺少赛季', data: row };
  if (!date) return { row: index + 2, status: 'error', message: '缺少颁发月份', data: row };

  const cutoff = Number(csvField(row, '分数线', '晋级分数线', 'cutoff'));
  const score = Number(csvField(row, '分数', 'score', 'Score'));
  const rankText = csvField(row, '名次', 'rank', 'Rank');
  const participantsText = csvField(row, '参赛人数', '总人数', 'participants', 'Participants');
  const rank = rankText ? Number(rankText) : null;
  const participants = participantsText ? Number(participantsText) : null;
  if (!Number.isInteger(cutoff) || cutoff < 0 || cutoff > FULL_SCORE) {
    return { row: index + 2, status: 'error', message: '分数线无效', data: row };
  }
  if (!Number.isInteger(score) || score < 0 || score > FULL_SCORE) {
    return { row: index + 2, status: 'error', message: '分数无效', data: row };
  }
  if (score < cutoff) {
    return { row: index + 2, status: 'error', message: '分数低于分数线', data: row };
  }
  if (rank !== null && (!Number.isInteger(rank) || rank < 1)) {
    return { row: index + 2, status: 'error', message: '名次无效', data: row };
  }
  if (participants !== null && (!Number.isInteger(participants) || participants < 1)) {
    return { row: index + 2, status: 'error', message: '参赛人数无效', data: row };
  }
  if (rank !== null && participants !== null && rank > participants) {
    return { row: index + 2, status: 'error', message: '名次不能大于参赛人数', data: row };
  }

  const data = {
    name,
    school: csvField(row, '学校', '学校 / 机构', 'school', 'School'),
    division,
    contest,
    season,
    date,
    event_id: event?.id || '',
    cutoff,
    score,
    rank,
    participants,
    cert_id: csvField(row, '证书编号', 'cert_id', 'Certificate ID')
  };

  if (data.cert_id && certificates.some(certificate => certificate.cert_id === data.cert_id)) {
    return { row: index + 2, status: 'duplicate', message: '证书编号已存在', data };
  }
  const key = duplicateKey(data);
  if (seenKeys.has(key)) return { row: index + 2, status: 'duplicate', message: '文件内重复', data };
  if (certificates.some(certificate => (
    certificate.kind !== 'champion'
    && !certificate.revoked
    && duplicateKey(certificate) === key
  ))) {
    return { row: index + 2, status: 'duplicate', message: '档案中已存在', data };
  }
  seenKeys.add(key);
  return { row: index + 2, status: 'ready', message: '可签发', data };
}

function filterOptions(values, allLabel) {
  return [{ value: ALL, label: allLabel }, ...values.map(value => ({ value, label: value }))];
}

function AdminLogin({ onLogin, loginError }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const login = async event => {
    event.preventDefault();
    setLoggingIn(true);
    try {
      await onLogin(username.trim(), password);
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <div className="page narrow-page admin-login-page">
      <div className="page-heading centered">
        <div className="eyebrow"><span /> ADMIN</div>
        <h1>管理员登录</h1>
        <p>审核申请、批量签发、维护赛事与证书档案。</p>
      </div>
      <Card padding={5} className="login-card">
        <div className="login-mark"><ShieldCheck size={25} /></div>
        <form onSubmit={login}>
          <VStack gap={3}>
            <TextInput
              label="用户名"
              value={username}
              onChange={setUsername}
              placeholder="管理员用户名"
              autoComplete="username"
            />
            <TextInput
              label="密码"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="管理员密码"
              autoComplete="current-password"
            />
            {loginError && <Banner status="error" title="无法登录" description={loginError} />}
            <Button
              label={loggingIn ? '登录中' : '登录'}
              variant="primary"
              type="submit"
              icon={loggingIn ? <Loader2 size={15} className="spin" /> : <ShieldCheck size={15} />}
              isDisabled={loggingIn}
            />
          </VStack>
        </form>
        <p className="login-note">管理会话 12 小时有效。请勿在公共设备上保持登录。</p>
      </Card>
    </div>
  );
}

function AdminConsole({ route, navigate, toast, onSessionExpired, onLogout }) {
  const params = route?.params || new URLSearchParams();
  const initialTab = TABS.includes(params.get('tab')) ? params.get('tab') : 'overview';
  const [tab, setTab] = useState(initialTab);
  const [applications, setApplications] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [aiReview, setAiReview] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [issuing, setIssuing] = useState(false);
  const [issued, setIssued] = useState(null);
  const [issueError, setIssueError] = useState('');
  const [eventForm, setEventForm] = useState(EMPTY_EVENT);
  const [eventBusy, setEventBusy] = useState(false);
  const [aiSettings, setAiSettings] = useState(null);
  const [aiForm, setAiForm] = useState({ api_key: '', base_url: '', model: '' });
  const [aiSaving, setAiSaving] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [zipQueue, setZipQueue] = useState([]);
  const [zipBusy, setZipBusy] = useState(false);
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkFile, setBulkFile] = useState(null);
  const [bulkError, setBulkError] = useState('');
  const [bulkResult, setBulkResult] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const zipRefs = useRef({});
  const months = useMemo(monthOptions, []);

  const [appFilters, setAppFilters] = useState({
    q: params.get('aq') || '',
    status: params.get('astatus') || ALL,
    division: params.get('adivision') || ALL,
    contest: params.get('acontest') || ALL,
    season: params.get('aseason') || ALL
  });
  const [certFilters, setCertFilters] = useState({
    q: params.get('cq') || '',
    kind: params.get('ckind') || ALL,
    division: params.get('cdivision') || ALL,
    contest: params.get('ccontest') || ALL,
    season: params.get('cseason') || ALL,
    status: params.get('cstatus') || ALL
  });
  const [appSort, setAppSort] = useState(readSort(params, 'asort', 'adir', [
    { sortKey: 'created_at', direction: 'descending' }
  ]));
  const [certSort, setCertSort] = useState(readSort(params, 'csort', 'cdir', [
    { sortKey: 'created_at', direction: 'descending' }
  ]));

  const handleApiError = apiError => {
    if (apiError.status === 401) onSessionExpired();
    else setError(apiError.message || '请求失败');
  };

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [applicationResult, certificateResult, eventResult] = await Promise.all([
        api('/api/applications'),
        api('/api/certificates'),
        api('/api/events')
      ]);
      setApplications(applicationResult.applications || []);
      setCertificates(certificateResult.certificates || []);
      setEvents(eventResult.events || []);
    } catch (apiError) {
      handleApiError(apiError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const next = new URLSearchParams();
    next.set('tab', tab);
    if (appFilters.q) next.set('aq', appFilters.q);
    if (appFilters.status !== ALL) next.set('astatus', appFilters.status);
    if (appFilters.division !== ALL) next.set('adivision', appFilters.division);
    if (appFilters.contest !== ALL) next.set('acontest', appFilters.contest);
    if (appFilters.season !== ALL) next.set('aseason', appFilters.season);
    if (appSort[0]) {
      next.set('asort', appSort[0].sortKey);
      next.set('adir', appSort[0].direction);
    }
    if (certFilters.q) next.set('cq', certFilters.q);
    if (certFilters.kind !== ALL) next.set('ckind', certFilters.kind);
    if (certFilters.division !== ALL) next.set('cdivision', certFilters.division);
    if (certFilters.contest !== ALL) next.set('ccontest', certFilters.contest);
    if (certFilters.season !== ALL) next.set('cseason', certFilters.season);
    if (certFilters.status !== ALL) next.set('cstatus', certFilters.status);
    if (certSort[0]) {
      next.set('csort', certSort[0].sortKey);
      next.set('cdir', certSort[0].direction);
    }
    window.history.replaceState(null, '', `#/admin?${next.toString()}`);
  }, [tab, appFilters, certFilters, appSort, certSort]);

  const contestOptions = useMemo(() => {
    const values = new Set([...CONTEST_OPTIONS, ...events.map(event => event.contest)]);
    return filterOptions([...values].filter(Boolean), '全部赛事');
  }, [events]);

  const seasonOptions = useMemo(() => {
    const values = new Set([
      ...SEASON_OPTIONS,
      ...events.map(event => event.season),
      ...applications.map(application => application.season),
      ...certificates.map(certificate => certificate.season)
    ]);
    return filterOptions([...values].filter(Boolean), '全部赛季');
  }, [applications, certificates, events]);

  const divisionOptions = useMemo(
    () => filterOptions(DIVISION_OPTIONS, '全部组别'),
    []
  );

  const filteredApplications = useMemo(() => applications.filter(application => (
    searchMatch(appFilters.q, application.apply_code, application.name, application.school)
    && (appFilters.status === ALL || application.status === appFilters.status)
    && (appFilters.division === ALL || application.division === appFilters.division)
    && (appFilters.contest === ALL || application.contest === appFilters.contest)
    && (appFilters.season === ALL || application.season === appFilters.season)
  )), [applications, appFilters]);

  const filteredCertificates = useMemo(() => certificates.filter(certificate => (
    searchMatch(certFilters.q, certificate.verify_code, certificate.name, certificate.school)
    && (certFilters.kind === ALL || certificate.kind === certFilters.kind)
    && (certFilters.division === ALL || certificate.division === certFilters.division)
    && (certFilters.contest === ALL || certificate.contest === certFilters.contest)
    && (certFilters.season === ALL || certificate.season === certFilters.season)
    && (certFilters.status === ALL
      || (certFilters.status === 'valid' && !certificate.revoked)
      || (certFilters.status === 'revoked' && certificate.revoked))
  )), [certificates, certFilters]);

  const appSortState = useTableSortableState({
    data: filteredApplications,
    sort: appSort,
    onSortChange: setAppSort,
    comparators: {
      score: (a, b) => Number(a.score) - Number(b.score),
      created_at: (a, b) => String(a.created_at).localeCompare(String(b.created_at))
    }
  });
  const appSortPlugin = useTableSortable(appSortState.sortConfig);
  const certSortState = useTableSortableState({
    data: filteredCertificates,
    sort: certSort,
    onSortChange: setCertSort,
    comparators: {
      score: (a, b) => Number(a.score) - Number(b.score),
      created_at: (a, b) => String(a.created_at).localeCompare(String(b.created_at))
    }
  });
  const certSortPlugin = useTableSortable(certSortState.sortConfig);
  const { selectionConfig, selectionState } = useTableSelectionState({
    data: certSortState.sortedData,
    idKey: 'verify_code',
    selectedKeys,
    setSelectedKeys
  });
  const selectionPlugin = useTableSelection(selectionConfig);

  const selectedCertificates = certSortState.sortedData.filter(certificate => (
    selectedKeys.has(certificate.verify_code)
  ));

  const pendingCount = applications.filter(application => ['pending', 'manual'].includes(application.status)).length;
  const advancementCount = certificates.filter(certificate => certificate.kind !== 'champion').length;
  const championCount = certificates.filter(certificate => certificate.kind === 'champion').length;
  const revokedCount = certificates.filter(certificate => certificate.revoked).length;

  const approve = async application => {
    try {
      const result = await api(`/api/applications/${encodeURIComponent(application.apply_code)}/approve`, {
        method: 'POST'
      });
      if (!result.success) throw new Error(result.message || '签发失败');
      setSelected(result.application);
      await loadAll();
      toast({
        body: result.champion_verify_code ? '已签发晋级证书与冠军证书' : '已签发晋级证书',
        type: 'success'
      });
    } catch (apiError) {
      handleApiError(apiError);
    }
  };

  useEffect(() => {
    setAiReview(null);
    setAiError('');
  }, [selected?.apply_code]);

  useEffect(() => {
    if (tab !== 'ai' || aiSettings) return;
    api('/api/admin/ai-settings')
      .then(result => applyAiSettings(result.settings))
      .catch(handleApiError);
  }, [tab, aiSettings]);

  const runAiReview = async () => {
    if (!selected) return;
    setAiBusy(true);
    setAiError('');
    try {
      const result = await api(`/api/applications/${encodeURIComponent(selected.apply_code)}/ai-review`, {
        method: 'POST'
      });
      if (!result.success) throw new Error(result.message || 'AI 审核失败');
      setAiReview(result.review);
      toast({ body: 'AI 预审完成，请人工复核', type: 'success' });
    } catch (error) {
      setAiError(error.message || 'AI 审核失败');
    } finally {
      setAiBusy(false);
    }
  };

  const reject = async application => {
    try {
      const result = await api(`/api/applications/${encodeURIComponent(application.apply_code)}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: rejectReason })
      });
      if (!result.success) throw new Error(result.message || '操作失败');
      setSelected(result.application);
      setRejecting(false);
      setRejectReason('');
      await loadAll();
      toast({ body: '已拒绝申请', type: 'success' });
    } catch (apiError) {
      handleApiError(apiError);
    }
  };

  const issue = async () => {
    setIssueError('');
    setIssued(null);
    if (form.cutoff === '' || form.score === '') {
      return setIssueError('请填写晋级分数线与选手分数');
    }
    const cutoff = Number(form.cutoff);
    const score = Number(form.score);
    if (!form.name.trim()) return setIssueError('请填写选手姓名');
    if (!Number.isFinite(cutoff) || cutoff < 0 || cutoff > FULL_SCORE) return setIssueError('晋级分数线无效');
    if (!Number.isFinite(score) || score < 0 || score > FULL_SCORE) return setIssueError('选手分数无效');
    if (score < cutoff) return setIssueError('选手分数需不低于晋级分数线');

    setIssuing(true);
    try {
      const result = await api('/api/certificate', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      if (!result.success) throw new Error(result.message || '签发失败');
      setIssued(result);
      await loadAll();
      toast({
        body: result.champion_verify_code ? '已签发晋级与冠军证书' : '已签发晋级证书',
        type: 'success'
      });
    } catch (apiError) {
      if (apiError.status === 401) handleApiError(apiError);
      else setIssueError(apiError.message || '签发失败');
    } finally {
      setIssuing(false);
    }
  };

  const selectIssueEvent = value => {
    const event = events.find(item => item.id === value);
    setForm(current => ({
      ...current,
      event_id: value || '',
      ...(event ? { contest: event.contest, season: event.season, date: event.date } : {})
    }));
  };

  const createEvent = async () => {
    setEventBusy(true);
    setError('');
    try {
      const result = await api('/api/events', {
        method: 'POST',
        body: JSON.stringify(eventForm)
      });
      if (!result.success) throw new Error(result.message || '创建赛事失败');
      setEventForm(EMPTY_EVENT);
      await loadAll();
      toast({ body: '赛事档案已创建', type: 'success' });
    } catch (apiError) {
      handleApiError(apiError);
    } finally {
      setEventBusy(false);
    }
  };

  const applyAiSettings = settings => {
    setAiSettings(settings);
    setAiForm({ api_key: '', base_url: settings.base_url, model: settings.model });
  };

  const saveAiSettings = async () => {
    setAiSaving(true);
    setError('');
    try {
      const result = await api('/api/admin/ai-settings', {
        method: 'PUT',
        body: JSON.stringify(aiForm)
      });
      applyAiSettings(result.settings);
      toast({ body: 'AI 审核设置已保存', type: 'success' });
    } catch (apiError) {
      handleApiError(apiError);
    } finally {
      setAiSaving(false);
    }
  };

  const clearAiKey = async () => {
    setAiSaving(true);
    setError('');
    try {
      const result = await api('/api/admin/ai-settings', {
        method: 'PUT',
        body: JSON.stringify({ clear_key: true, base_url: aiForm.base_url, model: aiForm.model })
      });
      applyAiSettings(result.settings);
      toast({ body: '已清除后台保存的密钥', type: 'success' });
    } catch (apiError) {
      handleApiError(apiError);
    } finally {
      setAiSaving(false);
    }
  };

  const openConfirm = (type, item, extra = {}) => {
    setConfirmState({ type, item, reason: '', ...extra });
  };

  const runConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    setError('');
    try {
      if (confirmState.type === 'revoke') {
        const result = await api(`/api/certificates/${encodeURIComponent(confirmState.item.verify_code)}/revoke`, {
          method: 'POST',
          body: JSON.stringify({ reason: confirmState.reason })
        });
        if (!result.success) throw new Error(result.message || '撤销失败');
        toast({ body: confirmState.item.champion_verify_code ? '证书及关联冠军证书已撤销' : '证书已撤销', type: 'success' });
      } else if (confirmState.type === 'restore') {
        const result = await api(`/api/certificates/${encodeURIComponent(confirmState.item.verify_code)}/restore`, {
          method: 'POST'
        });
        if (!result.success) throw new Error(result.message || '恢复失败');
        toast({ body: '证书已恢复', type: 'success' });
      } else if (confirmState.type === 'delete-certificate') {
        const result = await api(`/api/certificates/${encodeURIComponent(confirmState.item.verify_code)}`, {
          method: 'DELETE'
        });
        if (!result.success) throw new Error(result.message || '删除失败');
        toast({ body: '证书已删除', type: 'success' });
      } else if (confirmState.type === 'delete-application') {
        const result = await api(`/api/applications/${encodeURIComponent(confirmState.item.apply_code)}`, {
          method: 'DELETE'
        });
        if (!result.success) throw new Error(result.message || '删除失败');
        setSelected(null);
        toast({ body: '申请已删除', type: 'success' });
      } else if (confirmState.type === 'delete-event') {
        const result = await api(`/api/events/${encodeURIComponent(confirmState.item.id)}`, {
          method: 'DELETE'
        });
        if (!result.success) throw new Error(result.message || '删除失败');
        toast({ body: '赛事档案已删除', type: 'success' });
      }
      setConfirmState(null);
      await loadAll();
    } catch (apiError) {
      handleApiError(apiError);
    } finally {
      setConfirmBusy(false);
    }
  };

  const exportZip = async format => {
    if (!selectedCertificates.length) return;
    if (selectedCertificates.length > 20) {
      toast({ body: '单次最多导出 20 张证书', type: 'error' });
      return;
    }
    setZipBusy(true);
    setZipQueue(selectedCertificates);
    try {
      for (let attempt = 0; attempt < 80; attempt += 1) {
        if (selectedCertificates.every(certificate => zipRefs.current[certificate.verify_code])) break;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      const zip = new JSZip();
      for (const certificate of selectedCertificates) {
        const element = zipRefs.current[certificate.verify_code];
        if (!element) throw new Error(`无法渲染 ${certificate.verify_code}`);
        const name = certificateFilename(certificate);
        if (format === 'pdf') {
          const result = await certificatePdfBlob(element, name);
          zip.file(result.filename, result.blob);
        } else {
          const canvas = await renderCertificateCanvas(element);
          zip.file(`${name}.png`, await canvasToBlob(canvas));
        }
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, `USACO-certificates-${Date.now()}.zip`);
      toast({ body: `已导出 ${selectedCertificates.length} 张证书`, type: 'success' });
    } catch (exportError) {
      toast({ body: exportError.message || '批量导出失败', type: 'error' });
    } finally {
      setZipBusy(false);
      setZipQueue([]);
    }
  };

  const copyFilterLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    toast({ body: '当前筛选链接已复制', type: 'success' });
  };

  const loadBulkCsv = async file => {
    setBulkFile(file);
    setBulkResult(null);
    setBulkError('');
    if (!file) {
      setBulkRows([]);
      return;
    }
    setBulkBusy(true);
    try {
      const text = await readCsvText(file);
      const parsed = Papa.parse(text.replace(/^\uFEFF/, ''), {
        header: true,
        skipEmptyLines: 'greedy',
        transformHeader: header => header.trim()
      });
      if (parsed.errors?.length) {
        setBulkError(`CSV 解析提示：${parsed.errors[0].message}`);
      }
      const seen = new Set();
      const existingCertificates = certificates;
      const rows = parsed.data
        .filter(row => Object.values(row).some(value => String(value || '').trim() !== ''))
        .map((row, index) => validateBulkRow(row, index, events, existingCertificates, seen));
      setBulkRows(rows);
    } catch (parseError) {
      setBulkError(parseError.message || '无法读取 CSV');
      setBulkRows([]);
    } finally {
      setBulkBusy(false);
    }
  };

  const bulkReady = bulkRows.filter(row => row.status === 'ready');
  const bulkDuplicates = bulkRows.filter(row => row.status === 'duplicate').length;
  const bulkErrors = bulkRows.filter(row => row.status === 'error').length;
  const bulkChampions = bulkReady.filter(row => isChampionEligible(row.data.division, row.data.score)).length;

  const issueBulk = async () => {
    if (!bulkReady.length) return;
    setBulkBusy(true);
    setBulkError('');
    try {
      const result = await api('/api/bulk-issue', {
        method: 'POST',
        body: JSON.stringify({ records: bulkReady.map(row => row.data) })
      });
      if (!result.success) throw new Error(result.message || '批量签发失败');
      setBulkResult(result);
      await loadAll();
      toast({ body: `已签发 ${result.summary.created} 条记录`, type: 'success' });
    } catch (apiError) {
      handleApiError(apiError);
    } finally {
      setBulkBusy(false);
    }
  };

  const downloadCsvTemplate = () => {
    const header = '\uFEFF姓名,学校,组别,赛事ID,赛事,赛季,颁发月份,分数线,分数,名次,参赛人数,证书编号\n';
    downloadBlob(new Blob([header], { type: 'text/csv;charset=utf-8' }), 'usaco-certificate-template.csv');
  };

  const eventUsage = eventId => ({
    applications: applications.filter(application => application.event_id === eventId).length,
    certificates: certificates.filter(certificate => certificate.event_id === eventId).length
  });

  const recentApplications = applications.slice(0, 5);
  const recentCertificates = certificates.slice(0, 5);

  const applicationColumns = [
    {
      key: 'apply_code',
      header: '申请码',
      width: proportional(1.1, { minWidth: 130 }),
      sortable: true,
      renderCell: row => <span className="mono-code">{row.apply_code}</span>
    },
    {
      key: 'name',
      header: '选手',
      width: proportional(1.2),
      sortable: true,
      renderCell: row => (
        <div className="table-person">
          <strong>{row.name}</strong>
          <span>{row.school || '未填写学校'}</span>
        </div>
      )
    },
    {
      key: 'division',
      header: '晋级路径',
      width: proportional(1),
      sortable: true,
      renderCell: row => {
        const path = divisionPath(row.division);
        return <span>{path.from} → <strong>{path.to}</strong></span>;
      }
    },
    { key: 'contest', header: '赛事', width: proportional(1), sortable: true },
    {
      key: 'score',
      header: '分数',
      width: pixel(92),
      sortable: true,
      renderCell: row => (
        <span className="score-cell">
          {row.score}
          {isChampionEligible(row.division, row.score) && <Crown size={12} />}
        </span>
      )
    },
    {
      key: 'status',
      header: '状态',
      width: pixel(92),
      sortable: true,
      renderCell: row => statusBadge(row.status)
    },
    {
      key: 'created_at',
      header: '申请时间',
      width: pixel(166),
      sortable: true,
      renderCell: row => <span className="muted">{formatDate(row.created_at)}</span>
    },
    {
      key: 'actions',
      header: '',
      width: pixel(76),
      renderCell: row => (
        <Button label="查看" variant="secondary" size="sm" className="table-action-button" onClick={() => setSelected(row)} />
      )
    }
  ];

  const certificateColumns = [
    {
      key: 'verify_code',
      header: '防伪码',
      width: proportional(1.2, { minWidth: 185 }),
      sortable: true,
      renderCell: row => <span className="mono-code">{row.verify_code}</span>
    },
    {
      key: 'kind',
      header: '类型',
      width: pixel(82),
      sortable: true,
      renderCell: row => kindBadge(row.kind)
    },
    {
      key: 'name',
      header: '选手',
      width: proportional(1.1),
      sortable: true,
      renderCell: row => (
        <div className="table-person">
          <strong>{row.name}</strong>
          <span>{row.school || '未填写学校'}</span>
        </div>
      )
    },
    {
      key: 'division',
      header: '晋级路径',
      width: proportional(1),
      sortable: true,
      renderCell: row => {
        const path = divisionPath(row.division);
        return <span>{path.from} → <strong>{path.to}</strong></span>;
      }
    },
    { key: 'contest', header: '赛事', width: proportional(0.9), sortable: true },
    {
      key: 'score',
      header: '分数',
      width: pixel(76),
      sortable: true,
      renderCell: row => `${row.score}`
    },
    {
      key: 'revoked',
      header: '状态',
      width: pixel(88),
      sortable: true,
      renderCell: row => revokedBadge(row.revoked)
    },
    {
      key: 'actions',
      header: '',
      width: pixel(108),
      renderCell: row => (
        <div className="table-actions">
          <Button
            label="查看证书"
            variant="ghost"
            size="sm"
            isIconOnly
            tooltip="查看证书"
            icon={<ExternalLink size={14} />}
            className="table-action-button"
            onClick={() => navigate('verify', { code: row.verify_code })}
          />
          <Button
            label={row.revoked ? '恢复' : '撤销'}
            variant={row.revoked ? 'secondary' : 'ghost'}
            size="sm"
            isIconOnly
            tooltip={row.revoked ? '恢复证书' : '撤销证书'}
            icon={row.revoked ? <RotateCcw size={14} /> : <Ban size={14} />}
            className="table-action-button"
            onClick={() => openConfirm(row.revoked ? 'restore' : 'revoke', row)}
          />
          <Button
            label="删除"
            variant="ghost"
            size="sm"
            isIconOnly
            tooltip="删除证书"
            icon={<Trash2 size={14} />}
            className="table-action-button"
            onClick={() => openConfirm('delete-certificate', row)}
          />
        </div>
      )
    }
  ];

  const bulkColumns = [
    { key: 'row', header: '行', width: pixel(54) },
    {
      key: 'status',
      header: '状态',
      width: pixel(86),
      renderCell: row => row.status === 'ready'
        ? <Badge variant="success" label="可签发" />
        : row.status === 'duplicate'
          ? <Badge variant="warning" label="重复" />
          : <Badge variant="error" label="错误" />
    },
    {
      key: 'name',
      header: '选手',
      width: proportional(1),
      renderCell: row => row.data?.name || '-'
    },
    {
      key: 'division',
      header: '组别',
      width: pixel(90),
      renderCell: row => row.data?.division || '-'
    },
    {
      key: 'contest',
      header: '赛事 / 赛季',
      width: proportional(1.2),
      renderCell: row => row.data?.contest && row.data?.season ? `${row.data.contest} · ${row.data.season}` : '-'
    },
    {
      key: 'score',
      header: '分数',
      width: pixel(80),
      renderCell: row => row.data?.score !== undefined && row.data?.cutoff !== undefined
        ? `${row.data.score} / ${row.data.cutoff}`
        : '-'
    },
    {
      key: 'message',
      header: '说明',
      width: proportional(1),
      renderCell: row => <span className="muted">{row.message}</span>
    }
  ];

  const eventColumns = [
    { key: 'name', header: '赛事名称', width: proportional(1.2), renderCell: row => <strong>{row.name}</strong> },
    { key: 'contest', header: '场次', width: proportional(1), renderCell: row => row.contest },
    { key: 'season', header: '赛季', width: pixel(110), renderCell: row => row.season },
    { key: 'date', header: '颁发月份', width: pixel(130), renderCell: row => row.date },
    {
      key: 'usage',
      header: '引用',
      width: pixel(110),
      renderCell: row => {
        const usage = eventUsage(row.id);
        return <span className="muted">{usage.applications} 申请 · {usage.certificates} 证书</span>;
      }
    },
    {
      key: 'actions',
      header: '',
      width: pixel(90),
      renderCell: row => {
        const usage = eventUsage(row.id);
        return (
          <Button
            label="删除"
            variant="ghost"
            size="sm"
            className="table-action-button"
            isDisabled={usage.applications + usage.certificates > 0}
            onClick={() => openConfirm('delete-event', row)}
          />
        );
      }
    }
  ];

  return (
    <div className="page admin-page">
      <div className="admin-heading">
        <div className="page-heading">
          <div className="eyebrow"><span /> ADMIN CONSOLE</div>
          <h1>管理控制台</h1>
          <p>审核、签发、批量导入与维护档案。所有管理操作都需要有效会话。</p>
        </div>
        <div className="admin-heading-actions">
          <Button label="刷新" variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={loadAll} isDisabled={loading} />
          <Button label="退出登录" variant="ghost" size="sm" icon={<LogOut size={14} />} onClick={onLogout} />
        </div>
      </div>

      <TabList value={tab} onChange={setTab} hasDivider className="admin-tabs">
        <Tab value="overview" label="概览" />
        <Tab value="applications" label="申请审核" />
        <Tab value="issue" label="直接签发" />
        <Tab value="bulk" label="批量签发" />
        <Tab value="certificates" label="证书档案" />
        <Tab value="events" label="赛事档案" />
        <Tab value="ai" label="AI 审核" />
      </TabList>

      {error && (
        <div className="inline-stack">
          <Banner status="error" title="操作失败" description={error} isDismissable onDismiss={() => setError('')} />
        </div>
      )}

      {tab === 'overview' && (
        <div className="admin-overview">
          <div className="admin-stats">
            <Card padding={4} className="admin-stat">
              <span className="admin-stat-icon"><CalendarDays size={18} /></span>
              <strong>{pendingCount}</strong>
              <span>待审核申请</span>
            </Card>
            <Card padding={4} className="admin-stat">
              <span className="admin-stat-icon"><FileText size={18} /></span>
              <strong>{advancementCount}</strong>
              <span>晋级证书</span>
            </Card>
            <Card padding={4} className="admin-stat">
              <span className="admin-stat-icon is-champion"><Crown size={18} /></span>
              <strong>{championCount}</strong>
              <span>冠军证书</span>
            </Card>
            <Card padding={4} className="admin-stat">
              <span className="admin-stat-icon is-revoked"><Ban size={18} /></span>
              <strong>{revokedCount}</strong>
              <span>已撤销证书</span>
            </Card>
          </div>

          <div className="admin-recent-grid">
            <Card padding={4} className="admin-card">
              <div className="admin-card-head">
                <div>
                  <h2>最近申请</h2>
                  <p>最新 5 条申请记录。</p>
                </div>
                <Button label="查看全部" variant="ghost" size="sm" onClick={() => setTab('applications')} />
              </div>
              <div className="admin-recent-list">
                {recentApplications.length ? recentApplications.map(application => (
                  <ClickableCard
                    className="admin-recent-row"
                    key={application.apply_code}
                    label={`${application.name} ${application.apply_code}`}
                    padding={0}
                    variant="transparent"
                    onClick={() => setSelected(application)}
                  >
                    <div>
                      <strong>{application.name}</strong>
                      <span>{application.apply_code} · {application.contest}</span>
                    </div>
                    {statusBadge(application.status)}
                  </ClickableCard>
                )) : <span className="muted">暂无申请</span>}
              </div>
            </Card>

            <Card padding={4} className="admin-card">
              <div className="admin-card-head">
                <div>
                  <h2>最近签发</h2>
                  <p>最新 5 张证书记录。</p>
                </div>
                <Button label="查看全部" variant="ghost" size="sm" onClick={() => setTab('certificates')} />
              </div>
              <div className="admin-recent-list">
                {recentCertificates.length ? recentCertificates.map(certificate => (
                  <ClickableCard
                    className="admin-recent-row"
                    key={certificate.verify_code}
                    label={`${certificate.name} ${certificate.verify_code}`}
                    padding={0}
                    variant="transparent"
                    onClick={() => navigate('verify', { code: certificate.verify_code })}
                  >
                    <div>
                      <strong>{certificate.name}</strong>
                      <span>{certificate.verify_code} · {certificate.contest}</span>
                    </div>
                    <HStack gap={1}>
                      {kindBadge(certificate.kind)}
                      {certificate.revoked && <Badge variant="error" label="撤销" />}
                    </HStack>
                  </ClickableCard>
                )) : <span className="muted">暂无证书</span>}
              </div>
            </Card>
          </div>

          <Card padding={4} className="admin-card admin-quick-actions">
            <div>
              <h2>快捷操作</h2>
              <p>从常用入口开始。</p>
            </div>
            <div className="admin-quick-buttons">
              <Button label="直接签发" variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setTab('issue')} />
              <Button label="批量导入 CSV" variant="secondary" size="sm" icon={<FileSpreadsheet size={14} />} onClick={() => setTab('bulk')} />
              <Button label="新建赛事档案" variant="secondary" size="sm" icon={<CalendarDays size={14} />} onClick={() => setTab('events')} />
            </div>
          </Card>
        </div>
      )}

      {tab === 'applications' && (
        <Card padding={4} className="admin-card">
          <div className="admin-card-head">
            <div>
              <h2>申请审核</h2>
              <p>筛选、核对材料，通过后系统按成绩签发一张或两张证书。</p>
            </div>
            <Badge label={`${appSortState.sortedData.length} / ${applications.length}`} variant="neutral" />
          </div>
          <div className="admin-filters">
            <TextInput
              label="搜索"
              value={appFilters.q}
              onChange={value => setAppFilters({ ...appFilters, q: value })}
              placeholder="申请码 / 姓名 / 学校"
              startIcon={<Search size={14} />}
            />
            <Selector label="状态" value={appFilters.status} options={[
              { value: ALL, label: '全部状态' },
              { value: 'pending', label: 'AI 审核中' },
              { value: 'manual', label: '待人工复核' },
              { value: 'approved', label: '已通过' },
              { value: 'rejected', label: '未通过' }
            ]} onChange={value => setAppFilters({ ...appFilters, status: value || ALL })} />
            <Selector label="组别" value={appFilters.division} options={divisionOptions} onChange={value => setAppFilters({ ...appFilters, division: value || ALL })} />
            <Selector label="赛事" value={appFilters.contest} options={contestOptions} onChange={value => setAppFilters({ ...appFilters, contest: value || ALL })} />
            <Selector label="赛季" value={appFilters.season} options={seasonOptions} onChange={value => setAppFilters({ ...appFilters, season: value || ALL })} />
            <Button
              label="清除筛选"
              variant="ghost"
              size="sm"
              onClick={() => setAppFilters({ q: '', status: ALL, division: ALL, contest: ALL, season: ALL })}
            />
            <Button label="复制链接" variant="ghost" size="sm" onClick={copyFilterLink} />
          </div>
          {loading ? (
            <div className="admin-loading"><Loader2 size={20} className="spin" /> 正在载入申请…</div>
          ) : appSortState.sortedData.length ? (
            <Table
              data={appSortState.sortedData}
              columns={applicationColumns}
              density="compact"
              hasHover
              dividers="rows"
              textOverflow="truncate"
              plugins={{ sort: appSortPlugin }}
            />
          ) : (
            <EmptyState title="没有匹配的申请" description="调整筛选条件，或等待新的申请提交。" />
          )}
        </Card>
      )}

      {tab === 'issue' && (
        <Card padding={4} className="admin-card">
          <div className="admin-card-head">
            <div>
              <h2>直接签发</h2>
              <p>适合线下核验、补发或批量之外的单独签发。</p>
            </div>
            {isChampionEligible(form.division, form.score) && (
              <Badge label="将同时签发冠军证书" variant="yellow" icon={<Crown size={11} />} />
            )}
          </div>
          <div className="form-grid two admin-form-grid">
            <TextInput label="选手姓名" value={form.name} onChange={value => setForm({ ...form, name: value })} isRequired />
            <TextInput label="学校 / 机构" value={form.school} onChange={value => setForm({ ...form, school: value })} isOptional />
            <Selector
              label="赛事档案"
              value={form.event_id}
              options={events.map(event => ({ value: event.id, label: `${event.name} · ${event.contest} · ${event.season}` }))}
              onChange={selectIssueEvent}
              placeholder="手动填写，或选择赛事档案"
              hasClear
              isOptional
            />
            <Selector label="晋级组别" value={form.division} options={DIVISION_OPTIONS} onChange={value => setForm({ ...form, division: value })} isRequired />
            <Selector label="赛事场次" value={form.contest} options={CONTEST_OPTIONS} onChange={value => setForm({ ...form, contest: value })} isDisabled={Boolean(form.event_id)} isRequired />
            <Selector label="赛季" value={form.season} options={SEASON_OPTIONS} onChange={value => setForm({ ...form, season: value })} isDisabled={Boolean(form.event_id)} isRequired />
            <Selector label="颁发月份" value={form.date} options={months} onChange={value => setForm({ ...form, date: value })} isDisabled={Boolean(form.event_id)} isRequired />
            <NumberInput label="晋级分数线" value={form.cutoff === '' ? null : Number(form.cutoff)} onChange={value => setForm({ ...form, cutoff: value === null ? '' : String(value) })} min={0} max={FULL_SCORE} isIntegerOnly hasClear isRequired />
            <NumberInput label="选手分数" value={form.score === '' ? null : Number(form.score)} onChange={value => setForm({ ...form, score: value === null ? '' : String(value) })} min={0} max={FULL_SCORE} isIntegerOnly hasClear isRequired />
            <NumberInput label="官方名次" value={form.rank === '' ? null : Number(form.rank)} onChange={value => setForm({ ...form, rank: value === null ? '' : String(value) })} min={1} isIntegerOnly hasClear isOptional />
            <NumberInput label="参赛人数" value={form.participants === '' ? null : Number(form.participants)} onChange={value => setForm({ ...form, participants: value === null ? '' : String(value) })} min={1} isIntegerOnly hasClear isOptional />
            <TextInput label="证书编号" value={form.cert_id} onChange={value => setForm({ ...form, cert_id: value })} placeholder="可选，留空自动生成" isOptional />
          </div>
          {issueError && <Banner status="error" title="无法签发" description={issueError} />}
          <div className="form-actions">
            <Button label={issuing ? '正在签发' : '签发证书'} variant="primary" icon={issuing ? <Loader2 size={15} className="spin" /> : <Check size={15} />} isDisabled={issuing} onClick={issue} />
            <Button label="重置" variant="ghost" onClick={() => { setForm(EMPTY_FORM); setIssued(null); setIssueError(''); }} />
          </div>
          {issued && (
            <div className="issued-panel">
              <div className="issued-panel-head">
                <Check size={17} />
                <strong>签发完成</strong>
                <span>请将防伪码发送给选手。</span>
              </div>
              <IssuedCodes
                verifyCode={issued.verify_code}
                championVerifyCode={issued.champion_verify_code}
                navigate={navigate}
                toast={toast}
              />
            </div>
          )}
        </Card>
      )}

      {tab === 'bulk' && (
        <div className="admin-bulk-layout">
          <Card padding={4} className="admin-card">
            <div className="admin-card-head">
              <div>
                <h2>CSV 批量签发</h2>
                <p>先预览校验结果，再确认签发。单次最多 200 条，建议每批不超过 50 条。</p>
              </div>
              <Button label="下载模板" variant="secondary" size="sm" icon={<FileDown size={14} />} onClick={downloadCsvTemplate} />
            </div>
            <div className="bulk-import-box">
              <FileInput
                label="选择 CSV 文件"
                value={bulkFile}
                onChange={loadBulkCsv}
                accept=".csv,text/csv"
                mode="dropzone"
                placeholder="点击或拖拽 CSV 文件"
                description="支持 UTF-8 与 GBK。列：姓名、学校、组别、赛事ID、赛事、赛季、颁发月份、分数线、分数、名次、参赛人数、证书编号。"
                isOptional
              />
              <div className="bulk-help">
                <Info size={14} />
                <span>填写赛事 ID 时，赛事、赛季与颁发月份会从赛事档案自动带出。</span>
              </div>
            </div>
            {bulkError && <Banner status="warning" title="CSV 提示" description={bulkError} />}
            {bulkRows.length > 0 && (
              <>
                <div className="bulk-summary">
                  <Badge variant="success" label={`可签发 ${bulkReady.length}`} />
                  <Badge variant="warning" label={`重复 ${bulkDuplicates}`} />
                  <Badge variant="error" label={`错误 ${bulkErrors}`} />
                  <Badge variant="yellow" label={`预计冠军 ${bulkChampions}`} />
                </div>
                <div className="admin-table-scroll">
                  <Table data={bulkRows} columns={bulkColumns} density="compact" dividers="rows" textOverflow="truncate" />
                </div>
                <div className="form-actions">
                  <Button
                    label={bulkBusy ? '正在签发' : `确认签发 ${bulkReady.length} 条`}
                    variant="primary"
                    icon={bulkBusy ? <Loader2 size={15} className="spin" /> : <UploadCloud size={15} />}
                    isDisabled={bulkBusy || !bulkReady.length}
                    onClick={issueBulk}
                  />
                  <Button label="清空文件" variant="ghost" onClick={() => { setBulkFile(null); setBulkRows([]); setBulkResult(null); setBulkError(''); }} />
                </div>
              </>
            )}
            {bulkResult && (
              <div className="issued-panel">
                <div className="issued-panel-head">
                  <Check size={17} />
                  <strong>批量签发完成</strong>
                  <span>新增 {bulkResult.summary.created} · 跳过 {bulkResult.summary.skipped} · 冠军 {bulkResult.summary.champions} · 错误 {bulkResult.summary.errors}</span>
                </div>
                {bulkResult.errors?.length > 0 && (
                  <ul className="bulk-error-list">
                    {bulkResult.errors.slice(0, 8).map(item => (
                      <li key={`${item.row}-${item.message}`}>第 {item.row} 行：{item.message}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Card>

          <Card padding={4} className="admin-card bulk-columns-card">
            <h2>列说明</h2>
            <dl className="bulk-column-list">
              <div><dt>姓名</dt><dd>必填</dd></div>
              <div><dt>组别</dt><dd>Silver / Gold / Platinum</dd></div>
              <div><dt>赛事ID</dt><dd>可选，优先于手动赛事字段</dd></div>
              <div><dt>分数线 / 分数</dt><dd>0–1000 的整数</dd></div>
              <div><dt>证书编号</dt><dd>可选，用于去重</dd></div>
            </dl>
          </Card>
        </div>
      )}

      {tab === 'certificates' && (
        <Card padding={4} className="admin-card">
          <div className="admin-card-head">
            <div>
              <h2>证书档案</h2>
              <p>搜索、筛选、批量导出与撤销管理。撤销晋级证书会同步撤销关联冠军证书。</p>
            </div>
            <Badge label={`${certSortState.sortedData.length} / ${certificates.length}`} variant="neutral" />
          </div>
          <div className="admin-filters">
            <TextInput label="搜索" value={certFilters.q} onChange={value => setCertFilters({ ...certFilters, q: value })} placeholder="防伪码 / 姓名 / 学校" startIcon={<Search size={14} />} />
            <Selector label="类型" value={certFilters.kind} options={[{ value: ALL, label: '全部类型' }, { value: 'advancement', label: '晋级证书' }, { value: 'champion', label: '冠军证书' }]} onChange={value => setCertFilters({ ...certFilters, kind: value || ALL })} />
            <Selector label="组别" value={certFilters.division} options={divisionOptions} onChange={value => setCertFilters({ ...certFilters, division: value || ALL })} />
            <Selector label="赛事" value={certFilters.contest} options={contestOptions} onChange={value => setCertFilters({ ...certFilters, contest: value || ALL })} />
            <Selector label="赛季" value={certFilters.season} options={seasonOptions} onChange={value => setCertFilters({ ...certFilters, season: value || ALL })} />
            <Selector label="状态" value={certFilters.status} options={[{ value: ALL, label: '全部状态' }, { value: 'valid', label: '有效' }, { value: 'revoked', label: '已撤销' }]} onChange={value => setCertFilters({ ...certFilters, status: value || ALL })} />
            <Button label="清除筛选" variant="ghost" size="sm" onClick={() => setCertFilters({ q: '', kind: ALL, division: ALL, contest: ALL, season: ALL, status: ALL })} />
            <Button label="复制链接" variant="ghost" size="sm" onClick={copyFilterLink} />
          </div>

          <TableSelectionToolbar
            selection={selectionState}
            label="证书批量操作"
            clearLabel="清空选择"
            renderSelectionLabel={count => `已选择 ${count} 张`}
            startContent={(
              <div className="admin-selection-actions">
                <Button label="导出 PNG ZIP" variant="secondary" size="sm" icon={zipBusy ? <Loader2 size={14} className="spin" /> : <FolderArchive size={14} />} isDisabled={zipBusy || !selectedCertificates.length} onClick={() => exportZip('png')} />
                <Button label="导出 PDF ZIP" variant="secondary" size="sm" icon={zipBusy ? <Loader2 size={14} className="spin" /> : <Download size={14} />} isDisabled={zipBusy || !selectedCertificates.length} onClick={() => exportZip('pdf')} />
                <span className="admin-selection-hint">单次最多 20 张</span>
              </div>
            )}
          />

          {loading ? (
            <div className="admin-loading"><Loader2 size={20} className="spin" /> 正在载入证书…</div>
          ) : certSortState.sortedData.length ? (
            <Table
              data={certSortState.sortedData}
              columns={certificateColumns}
              density="compact"
              hasHover
              dividers="rows"
              textOverflow="truncate"
              idKey="verify_code"
              plugins={{ selection: selectionPlugin, sort: certSortPlugin }}
            />
          ) : (
            <EmptyState title="没有匹配的证书" description="调整筛选条件，或先签发一张证书。" />
          )}
        </Card>
      )}

      {tab === 'ai' && (
        <Card padding={4} className="admin-card admin-ai-card">
          <div className="admin-card-head">
            <div>
              <h2>AI 审核接入</h2>
              <p>用于申请预审。设置只保存在服务器，密钥不会回传到浏览器。</p>
            </div>
            <Badge
              variant={aiSettings?.configured ? 'green' : 'neutral'}
              label={aiSettings?.configured ? '已配置' : '未配置'}
            />
          </div>
          {aiSettings && (
            <VStack gap={3}>
              <Banner
                status={aiSettings.configured ? 'info' : 'warning'}
                title={aiSettings.configured ? '当前已启用 AI 预审' : '尚未配置 AI 密钥'}
                description={aiSettings.configured
                  ? `密钥 ${aiSettings.key_hint} · 来源${aiSettings.source === 'dashboard' ? '后台设置' : '服务器环境变量'}。AI 结论仅作参考，不会自动通过申请。`
                  : '填写兼容 OpenAI Chat Completions 的密钥与接口地址后，申请详情页会出现「AI 预审」按钮。'}
              />
              <div className="form-grid two">
                <TextInput
                  label="API Key"
                  type="password"
                  value={aiForm.api_key}
                  onChange={value => setAiForm({ ...aiForm, api_key: value })}
                  placeholder={aiSettings.configured ? '留空则保留现有密钥' : 'sk-...'}
                  autoComplete="off"
                />
                <TextInput
                  label="模型"
                  value={aiForm.model}
                  onChange={value => setAiForm({ ...aiForm, model: value })}
                  placeholder="gpt-4o-mini"
                />
                <TextInput
                  label="接口地址"
                  value={aiForm.base_url}
                  onChange={value => setAiForm({ ...aiForm, base_url: value })}
                  placeholder="https://api.openai.com/v1"
                />
              </div>
              <div className="form-actions">
                <Button
                  label={aiSaving ? '保存中' : '保存设置'}
                  variant="primary"
                  icon={aiSaving ? <Loader2 size={15} className="spin" /> : <Check size={15} />}
                  isDisabled={aiSaving}
                  onClick={saveAiSettings}
                />
                {aiSettings.source === 'dashboard' && (
                  <Button
                    label="清除密钥"
                    variant="secondary"
                    icon={<Trash2 size={15} />}
                    isDisabled={aiSaving}
                    onClick={clearAiKey}
                  />
                )}
              </div>
            </VStack>
          )}
        </Card>
      )}

      {tab === 'events' && (
        <div className="admin-events-layout">
          <Card padding={4} className="admin-card">
            <div className="admin-card-head">
              <div>
                <h2>新建赛事档案</h2>
                <p>赛事档案供申请与直接签发复用，避免同一场次反复手填。</p>
              </div>
            </div>
            <div className="form-grid two admin-event-form">
              <TextInput label="赛事名称" value={eventForm.name} onChange={value => setEventForm({ ...eventForm, name: value })} placeholder="例如 2026 January Contest" isRequired />
              <Selector label="比赛场次" value={eventForm.contest} options={CONTEST_OPTIONS} onChange={value => setEventForm({ ...eventForm, contest: value })} isRequired />
              <Selector label="赛季" value={eventForm.season} options={SEASON_OPTIONS} onChange={value => setEventForm({ ...eventForm, season: value })} isRequired />
              <Selector label="颁发月份" value={eventForm.date} options={months} onChange={value => setEventForm({ ...eventForm, date: value })} isRequired />
            </div>
            <div className="form-actions">
              <Button label={eventBusy ? '创建中' : '创建赛事'} variant="primary" icon={eventBusy ? <Loader2 size={15} className="spin" /> : <Plus size={15} />} isDisabled={eventBusy} onClick={createEvent} />
            </div>
          </Card>

          <Card padding={4} className="admin-card">
            <div className="admin-card-head">
              <div>
                <h2>赛事列表</h2>
                <p>已被申请或证书引用的赛事不能删除。</p>
              </div>
              <Badge label={`${events.length} 个`} variant="neutral" />
            </div>
            {events.length ? (
              <Table data={events} columns={eventColumns} density="compact" hasHover dividers="rows" textOverflow="truncate" />
            ) : (
              <EmptyState title="还没有赛事档案" description="创建后可在申请页与直接签发页选择。" />
            )}
          </Card>
        </div>
      )}

      <Dialog
        isOpen={Boolean(selected)}
        onOpenChange={open => { if (!open) { setSelected(null); setRejecting(false); } }}
        width={780}
        maxHeight="86dvh"
        purpose="form"
      >
        <Layout
          header={(
            <DialogHeader
              title={selected ? `申请详情 · ${selected.name}` : '申请详情'}
              subtitle={selected?.apply_code}
              onOpenChange={open => { if (!open) { setSelected(null); setRejecting(false); } }}
              hasDivider
            />
          )}
          content={(
            <LayoutContent padding={4}>
              {selected && (
                <VStack gap={3}>
                  <HStack gap={2} vAlign="center">
                    {statusBadge(selected.status)}
                    {isChampionEligible(selected.division, selected.score) && (
                      <Badge variant="yellow" label="达到冠军证书条件" icon={<Crown size={11} />} />
                    )}
                  </HStack>
                  <div className="admin-detail-grid">
                    <DetailRow label="选手">{selected.name}</DetailRow>
                    <DetailRow label="学校">{selected.school || '未填写'}</DetailRow>
                    <DetailRow label="晋级路径">{divisionPath(selected.division).from} → {divisionPath(selected.division).to}</DetailRow>
                    <DetailRow label="赛事">{selected.contest}</DetailRow>
                    <DetailRow label="赛季">{selected.season}</DetailRow>
                    <DetailRow label="分数 / 晋级线">{selected.score} / {selected.cutoff}</DetailRow>
                    <DetailRow label="提交时间">{formatDate(selected.created_at)}</DetailRow>
                    <DetailRow label="颁发月份">{selected.date}</DetailRow>
                    {selected.username && (
                      <>
                        <DetailRow label="账户">{selected.username}</DetailRow>
                        <DetailRow label="昵称">{selected.nickname || '未填写'}</DetailRow>
                        <DetailRow label="毕业年份">{selected.graduation_year || '—'}</DetailRow>
                      </>
                    )}
                  </div>
                  <Divider variant="subtle" />
                  <div>
                    <h3 className="admin-subhead">证明材料</h3>
                    <AttachmentList attachments={selected.attachments} />
                  </div>
                  <div className="admin-ai-review">
                    <div className="admin-ai-head">
                      <div>
                        <h3 className="admin-subhead">AI 审核</h3>
                        <p>提交后自动核对截图中的组别与分数；通过则已自动签发，这里可重新复核。</p>
                      </div>
                      <Button
                        label={aiBusy ? '预审中' : '运行 AI 预审'}
                        variant="secondary"
                        size="sm"
                        icon={aiBusy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                        isDisabled={aiBusy || !['pending', 'manual'].includes(selected.status)}
                        onClick={runAiReview}
                      />
                    </div>
                    <p className="admin-ai-privacy">
                      点击后会把图片凭证发送给模型服务；PDF、超过 5MB 或超过 4 张的附件不会发送。
                    </p>
                    {aiError && <Banner status="warning" title="AI 预审未完成" description={aiError} />}
                    {(aiReview || selected.ai_review) && (() => {
                      const review = aiReview || selected.ai_review;
                      const meta = AI_DECISIONS[review.decision] || AI_DECISIONS.manual;
                      return (
                        <div className="admin-ai-result">
                          <div className="admin-ai-result-head">
                            <Badge label={meta.label} variant={meta.variant} />
                            <span>置信度 {Math.round((Number(review.confidence) || 0) * 100)}%</span>
                          </div>
                          <p>{review.summary || '模型未给出结论。'}</p>
                          <div className="admin-ai-checks">
                            {Object.entries(AI_CHECKS).map(([key, label]) => {
                              const value = review.checks?.[key];
                              return (
                                <span className={value === true ? 'is-ok' : value === false ? 'is-bad' : ''} key={key}>
                                  {value === true ? '✓' : value === false ? '✗' : '?'} {label}
                                </span>
                              );
                            })}
                          </div>
                          <div className="admin-ai-extracted">
                            <span>图片组别 <strong>{review.extracted?.division || '—'}</strong></span>
                            <span>图片分数 <strong>{review.extracted?.score ?? '—'}</strong></span>
                          </div>
                          {review.issues?.length > 0 && (
                            <ul className="admin-ai-issues">
                              {review.issues.map((issue, index) => <li key={index}>{issue}</li>)}
                            </ul>
                          )}
                          <small>
                            {review.model} · {formatDate(review.reviewed_at)} · 使用 {review.images_used || 0} 张图片
                            {review.skipped?.length ? ` · 跳过 ${review.skipped.length} 个附件` : ''}
                          </small>
                        </div>
                      );
                    })()}
                  </div>
                  {selected.verify_code && (
                    <>
                      <Divider variant="subtle" />
                      <div>
                        <h3 className="admin-subhead">已签发防伪码</h3>
                        <IssuedCodes
                          verifyCode={selected.verify_code}
                          championVerifyCode={selected.champion_verify_code}
                          navigate={navigate}
                          toast={toast}
                        />
                      </div>
                    </>
                  )}
                  {rejecting && (
                    <TextArea
                      label="拒绝原因"
                      value={rejectReason}
                      onChange={setRejectReason}
                      rows={3}
                      placeholder="说明未通过原因，选手可凭申请码查看"
                    />
                  )}
                </VStack>
              )}
            </LayoutContent>
          )}
          footer={(
            <LayoutFooter hasDivider>
              <HStack gap={2} hAlign="end">
                {['pending', 'manual'].includes(selected?.status) && !rejecting && (
                  <>
                    <Button label="拒绝" variant="destructive" icon={<X size={14} />} onClick={() => setRejecting(true)} />
                    <Button label="通过并签发" variant="primary" icon={<Check size={14} />} onClick={() => approve(selected)} />
                  </>
                )}
                {['pending', 'manual'].includes(selected?.status) && rejecting && (
                  <>
                    <Button label="取消" variant="secondary" onClick={() => setRejecting(false)} />
                    <Button label="确认拒绝" variant="destructive" onClick={() => reject(selected)} />
                  </>
                )}
                {selected && (
                  <Button label="删除申请" variant="ghost" icon={<Trash2 size={13} />} onClick={() => openConfirm('delete-application', selected)} />
                )}
              </HStack>
            </LayoutFooter>
          )}
        />
      </Dialog>

      <Dialog
        isOpen={Boolean(confirmState)}
        onOpenChange={open => { if (!open) setConfirmState(null); }}
        width={540}
        purpose="form"
      >
        <Layout
          header={(
            <DialogHeader
              title={
                confirmState?.type === 'revoke'
                  ? '撤销证书'
                  : confirmState?.type === 'restore'
                    ? '恢复证书'
                    : confirmState?.type === 'delete-event'
                      ? '删除赛事档案'
                      : '确认删除'
              }
              subtitle={confirmState?.item?.verify_code || confirmState?.item?.apply_code || confirmState?.item?.name}
              onOpenChange={open => { if (!open) setConfirmState(null); }}
              hasDivider
            />
          )}
          content={(
            <LayoutContent padding={4}>
              {confirmState?.type === 'revoke' && (
                <VStack gap={3}>
                  <p className="dialog-copy">
                    撤销后，验证页会明确显示“证书已撤销”，下载入口将被禁用。
                    {confirmState.item?.champion_verify_code ? ' 关联冠军证书会同步撤销。' : ''}
                  </p>
                  <TextArea label="撤销原因" value={confirmState.reason} onChange={value => setConfirmState({ ...confirmState, reason: value })} rows={3} placeholder="例如：成绩材料无法核验" />
                </VStack>
              )}
              {confirmState?.type === 'restore' && (
                <p className="dialog-copy">恢复后证书重新有效，并重新出现在验证与下载流程中。</p>
              )}
              {confirmState?.type === 'delete-certificate' && (
                <p className="dialog-copy">删除会永久移除该防伪码，且无法恢复。若只是暂停使用，请选择“撤销”。</p>
              )}
              {confirmState?.type === 'delete-application' && (
                <p className="dialog-copy">申请记录与全部附件会一并删除，且无法恢复。</p>
              )}
              {confirmState?.type === 'delete-event' && (
                <p className="dialog-copy">删除赛事档案后，申请页与直接签发页将不再显示该赛事。</p>
              )}
            </LayoutContent>
          )}
          footer={(
            <LayoutFooter hasDivider>
              <HStack gap={2} hAlign="end">
                <Button label="取消" variant="secondary" onClick={() => setConfirmState(null)} />
                <Button
                  label={confirmBusy ? '处理中' : confirmState?.type === 'revoke' ? '确认撤销' : confirmState?.type === 'restore' ? '确认恢复' : '确认删除'}
                  variant={confirmState?.type === 'restore' ? 'primary' : 'destructive'}
                  icon={confirmBusy ? <Loader2 size={14} className="spin" /> : confirmState?.type === 'restore' ? <RotateCcw size={14} /> : <Trash2 size={14} />}
                  isDisabled={confirmBusy}
                  onClick={runConfirm}
                />
              </HStack>
            </LayoutFooter>
          )}
        />
      </Dialog>

      {zipQueue.length > 0 && (
        <div className="bulk-export-stage" aria-hidden="true">
          {zipQueue.map(certificate => (
            <div key={certificate.verify_code}>
              <CertificateDocument
                ref={element => {
                  if (element) zipRefs.current[certificate.verify_code] = element;
                  else delete zipRefs.current[certificate.verify_code];
                }}
                certificate={certificate}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminPage({ route, navigate, toast }) {
  const [token, setTokenState] = useState(getToken());
  const [loginError, setLoginError] = useState('');

  const login = async (username, password) => {
    setLoginError('');
    try {
      const result = await api('/api/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      if (!result.success) throw new Error(result.message || '登录失败');
      setToken(result.token);
      setTokenState(result.token);
    } catch (loginFailure) {
      setLoginError(loginFailure.message || '登录失败');
    }
  };

  const logout = async () => {
    try {
      await api('/api/logout', { method: 'POST' });
    } catch {
      // Local logout should still work if the session already expired.
    }
    setToken('');
    setTokenState('');
  };

  if (!token) {
    return <AdminLogin onLogin={login} loginError={loginError} />;
  }

  return (
    <AdminConsole
      route={route}
      navigate={navigate}
      toast={toast}
      onSessionExpired={() => {
        setToken('');
        setTokenState('');
        setLoginError('登录已过期，请重新登录');
      }}
      onLogout={logout}
    />
  );
}

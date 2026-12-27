import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { FileInput } from '@astryxdesign/core/FileInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { CheckCircle2, Crown, Loader2, LogIn, Send } from 'lucide-react';
import { api } from '../lib/api.js';
import { useCurrentUser } from '../lib/useUser.js';
import {
  CONTEST_OPTIONS,
  FULL_SCORE,
  SEASON_OPTIONS,
  divisionPath,
  isChampionEligible,
  monthOptions
} from '../lib/certificate.js';

const INITIAL_FORM = {
  school: '',
  contest: '',
  season: SEASON_OPTIONS[SEASON_OPTIONS.length - 1],
  date: '',
  event_id: '',
  cutoff: '',
  score: ''
};

const metaLabelStyle = { color: 'var(--muted)', fontSize: 11 };
const metaValueStyle = { fontSize: 13, fontWeight: 600 };

export default function ApplyPage({ navigate }) {
  const { user, loading, error: userError } = useCurrentUser();
  const [form, setForm] = useState(INITIAL_FORM);
  const [files, setFiles] = useState([]);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [authExpired, setAuthExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [events, setEvents] = useState([]);
  const months = useMemo(monthOptions, []);

  const nextDivision = user?.next_division || null;
  const promotion = nextDivision ? divisionPath(nextDivision) : null;
  const championReady = isChampionEligible(nextDivision, form.score);

  useEffect(() => {
    if (!user) return;
    api('/api/events')
      .then(response => setEvents(response.events || []))
      .catch(() => setEvents([]));
  }, [user]);

  const update = key => value => setForm(current => ({ ...current, [key]: value }));

  const selectEvent = value => {
    const event = events.find(item => item.id === value);
    setForm(current => ({
      ...current,
      event_id: value || '',
      ...(event ? { contest: event.contest, season: event.season, date: event.date } : {})
    }));
  };

  const syncFiles = nextValue => {
    const incoming = Array.isArray(nextValue) ? nextValue : nextValue ? [nextValue] : [];
    const next = [];
    for (const file of incoming) {
      if (next.length >= 5) {
        setError('最多上传 5 个附件');
        break;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError(`${file.name} 超过 10MB 限制`);
        continue;
      }
      if (!next.some(item => item.name === file.name && item.size === file.size)) {
        next.push(file);
      }
    }
    setFiles(next);
  };

  const validate = () => {
    if (!form.contest) return '请选择赛事场次';
    if (!form.season) return '请选择赛季';
    if (!form.date) return '请选择颁发月份';
    if (form.cutoff === '' || form.score === '') return '请填写晋级分数线与选手分数';
    const cutoff = Number(form.cutoff);
    const score = Number(form.score);
    if (!Number.isFinite(cutoff) || cutoff < 0 || cutoff > FULL_SCORE) return '晋级分数线需在 0–1000 之间';
    if (!Number.isFinite(score) || score < 0 || score > FULL_SCORE) return '选手分数需在 0–1000 之间';
    if (score < cutoff) return '选手分数需不低于晋级分数线';
    if (!agreed) return '请先阅读并同意隐私政策';
    return '';
  };

  const submit = async () => {
    setError('');
    setAuthExpired(false);
    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }

    setSubmitting(true);
    try {
      const body = new FormData();
      body.append('school', form.school.trim());
      body.append('contest', form.contest);
      body.append('season', form.season);
      body.append('date', form.date);
      if (form.event_id) body.append('event_id', form.event_id);
      body.append('cutoff', String(form.cutoff));
      body.append('score', String(form.score));
      files.forEach(file => body.append('attachments', file));

      const response = await api('/api/user/applications', { method: 'POST', body });
      if (!response.success) throw new Error(response.message || '申请提交失败');
      setResult(true);
      setForm(INITIAL_FORM);
      setFiles([]);
      setAgreed(false);
    } catch (submitError) {
      if (submitError.status === 401) {
        setAuthExpired(true);
        setError('登录状态已失效，请重新登录后再提交');
      } else {
        setError(submitError.message || '申请提交失败');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="page narrow-page">
        <Card padding={5} className="form-card" style={{ textAlign: 'center' }}>
          <Loader2 size={22} className="spin" />
          <p style={{ margin: '12px 0 0', color: 'var(--muted)', fontSize: 12 }}>正在读取账户信息</p>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page narrow-page">
        <div className="page-heading centered">
          <div className="eyebrow"><span /> 证书申请</div>
          <h1>申请证书需要先登录</h1>
          <p>登录后，系统会根据账户的当前等级确定可以申请的下一级证书。</p>
        </div>
        <Card padding={5} className="success-card">
          <LogIn size={34} />
          <p className="success-note" style={{ marginTop: 18, paddingTop: 0, borderTop: 'none' }}>
            {userError || '本站为非官方网站，证书仅作学习记录、纪念与实体化展示。'}
          </p>
          <div className="success-actions">
            <Button label="去登录" variant="primary" onClick={() => navigate('account')} />
          </div>
        </Card>
      </div>
    );
  }

  if (result) {
    return (
      <div className="page narrow-page">
        <div className="page-heading centered">
          <div className="eyebrow"><span /> 申请已提交</div>
          <h1>AI 正在自动审核。</h1>
          <p>审核通过后，证书会出现在「我的申请」里。若材料不清晰，可能需要人工复核。</p>
        </div>
        <Card padding={5} className="success-card">
          <CheckCircle2 size={34} />
          <div className="success-actions">
            <Button label="查看我的申请" variant="primary" onClick={() => navigate('account')} />
            <Button label="再提交一条" variant="ghost" onClick={() => window.location.reload()} />
          </div>
          <p className="success-note">
            提交后由 AI 自动审核，通过即直接签发证书。请勿重复提交同一成绩；已有待处理申请时，后端会拒绝新申请。
          </p>
          <p className="success-disclaimer">
            本站为非官方网站。证书经审核后签发，仅作学习记录、纪念与实体化展示，不作为升学、申请或评奖依据。
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div className="eyebrow"><span /> 证书申请</div>
        <h1>申请下一级证书</h1>
        <p>使用账户信息申请晋级证书。提交后由 AI 自动审核，通过后证书会直接签发。</p>
      </div>

      <Card padding={4} className="form-card" style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px 28px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px' }}>
            <div>
              <div style={metaLabelStyle}>姓名</div>
              <div style={metaValueStyle}>{user.name}</div>
            </div>
            <div>
              <div style={metaLabelStyle}>昵称</div>
              <div style={metaValueStyle}>{user.nickname || '—'}</div>
            </div>
            <div>
              <div style={metaLabelStyle}>毕业年份</div>
              <div style={metaValueStyle}>{user.graduation_year}</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {promotion ? (
              <>
                <Badge label={promotion.from} variant="blue" />
                <span style={{ color: 'var(--gold)', fontSize: 13 }}>→</span>
                <Badge label={promotion.to} variant="yellow" />
              </>
            ) : (
              <Badge label={`${user.division} · 已到最高组别`} variant="neutral" />
            )}
          </div>
        </div>
      </Card>

      {!nextDivision ? (
        <Banner
          status="warning"
          title="已是最高组别"
          description="已是 Platinum，没有更高的组别可以申请。"
        />
      ) : (
        <div className="form-layout">
          <Card padding={4} className="form-card">
            <section className="form-section">
              <div className="form-section-head">
                <span>01</span>
                <div>
                  <h2>赛事信息</h2>
                  <p>选择已建立的赛事档案会自动带出场次、赛季与月份。</p>
                </div>
              </div>
              <div className="form-grid">
                <Selector
                  label="赛事档案"
                  value={form.event_id}
                  options={events.map(event => ({
                    value: event.id,
                    label: `${event.name} · ${event.contest} · ${event.season}`
                  }))}
                  onChange={selectEvent}
                  placeholder="可选，选择后自动填写赛事场次、赛季与月份"
                  hasClear
                  isOptional
                />
              </div>
              <div className="form-grid two" style={{ marginTop: 18 }}>
                <Selector
                  label="赛事场次"
                  value={form.contest}
                  options={CONTEST_OPTIONS}
                  onChange={update('contest')}
                  placeholder="请选择赛事场次"
                  isDisabled={Boolean(form.event_id)}
                  isRequired
                />
                <Selector
                  label="赛季"
                  value={form.season}
                  options={SEASON_OPTIONS}
                  onChange={update('season')}
                  placeholder="请选择赛季"
                  isDisabled={Boolean(form.event_id)}
                  isRequired
                />
              </div>
              <div className="form-grid two" style={{ marginTop: 18 }}>
                <Selector
                  label="颁发月份"
                  value={form.date}
                  options={months}
                  onChange={update('date')}
                  placeholder="请选择颁发月份"
                  isDisabled={Boolean(form.event_id)}
                  isRequired
                />
                <TextInput
                  label="学校 / 机构"
                  value={form.school}
                  onChange={update('school')}
                  placeholder="可选"
                  maxLength={60}
                  isOptional
                />
              </div>
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <span>02</span>
                <div>
                  <h2>成绩</h2>
                  <p>满分线为 {FULL_SCORE}。分数不得低于晋级分数线。</p>
                </div>
              </div>
              <div className="form-grid two">
                <NumberInput
                  label="晋级分数线"
                  value={form.cutoff === '' ? null : Number(form.cutoff)}
                  onChange={value => update('cutoff')(value === null ? '' : String(value))}
                  placeholder="例如 800"
                  min={0}
                  max={FULL_SCORE}
                  isIntegerOnly
                  hasClear
                  isRequired
                />
                <NumberInput
                  label="选手分数"
                  value={form.score === '' ? null : Number(form.score)}
                  onChange={value => update('score')(value === null ? '' : String(value))}
                  placeholder="例如 1000"
                  min={0}
                  max={FULL_SCORE}
                  isIntegerOnly
                  hasClear
                  isRequired
                />
              </div>
              {championReady && (
                <div className="champion-inline">
                  <Crown size={18} />
                  <div>
                    <strong>达到冠军证书条件</strong>
                    <span>{nextDivision} 满分将额外签发一张 Champion Certificate，并使用独立防伪码。</span>
                  </div>
                </div>
              )}
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <span>03</span>
                <div>
                  <h2>证明材料</h2>
                  <p>可选，最多 5 个文件。支持 JPG、PNG、WebP、GIF、PDF，单个不超过 10MB。</p>
                </div>
              </div>
              <FileInput
                label="证明材料"
                isLabelHidden
                value={files}
                onChange={syncFiles}
                accept=".jpg,.jpeg,.png,.webp,.gif,.pdf"
                isMultiple
                maxSize={10 * 1024 * 1024}
                maxFiles={5}
                mode="dropzone"
                placeholder="点击或拖拽上传证明材料"
                description="成绩截图、官方成绩页或 PDF 均可，最多 5 个文件。"
                isOptional
              />
            </section>

            <div className="privacy-consent">
              <CheckboxInput
                label="我已阅读并同意《隐私政策》，并同意将成绩截图发送给第三方模型进行自动审核"
                value={agreed}
                onChange={checked => setAgreed(checked)}
                isRequired
                width="100%"
              />
              <p className="privacy-consent-note">
                隐私政策说明我们收集的信息、用途、保存期限与你的权利。
                <a href="#/privacy">阅读《隐私政策》</a>
              </p>
            </div>

            {error && (
              <Banner
                status="error"
                title="无法提交"
                description={error}
                isDismissable
                onDismiss={() => setError('')}
              />
            )}

            <div className="form-actions">
              <Button
                label={submitting ? '正在提交' : '提交申请'}
                variant="primary"
                icon={submitting ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
                isDisabled={submitting}
                onClick={submit}
              />
              {authExpired && (
                <Button label="去登录" variant="secondary" icon={<LogIn size={15} />} onClick={() => navigate('account')} />
              )}
            </div>
          </Card>

          <aside className="form-aside">
            <Card padding={4} className="aside-card">
              <Badge label="晋级证书" variant="blue" />
              <h3>本次申请</h3>
              <p>证书正文会明确写出组别跨越，而不是只标记最终组别。</p>
              <div className="aside-path">
                <div className="is-selected">
                  <span>{promotion.from}</span>
                  <i>→</i>
                  <strong>{promotion.to}</strong>
                </div>
              </div>
            </Card>

            <Card padding={4} className="aside-card champion-aside">
              <Badge label="冠军证书" variant="yellow" />
              <h3>满分冠军证书</h3>
              <p>Gold 与 Platinum 达到 1000 分时，自动追加一张带独立防伪码的冠军证书。</p>
              <div className="aside-note">
                <Crown size={17} />
                <span>Silver 满分不签发冠军证书。</span>
              </div>
            </Card>

            <Card padding={4} className="aside-card">
              <h3>提交之后</h3>
              <ol className="mini-process">
                <li><span>1</span> 提交成绩与材料</li>
                <li><span>2</span> AI 自动审核</li>
                <li><span>3</span> 通过后在我的申请中查看</li>
              </ol>
            </Card>

            <Card padding={4} className="aside-card disclaimer-aside">
              <h3>网站声明</h3>
              <p>本站是非官方独立项目。证书经审核后签发，仅作纪念与学习记录，不作为升学、申请等依据。</p>
              <Button label="查看完整声明" variant="ghost" size="sm" onClick={() => navigate('disclaimer')} />
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}

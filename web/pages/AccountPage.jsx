import React, { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ArrowRight, Loader2, LogOut, Trash2, UserRound } from 'lucide-react';
import { api, setUserToken } from '../lib/api.js';
import { useCurrentUser } from '../lib/useUser.js';
import '../styles-account.css';

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,32}$/;
const GRADUATION_YEARS = Array.from({ length: 9 }, (_, index) => String(2026 + index));

const STATUS_META = {
  pending: { label: 'AI 审核中', variant: 'info' },
  manual: { label: '需人工复核', variant: 'warning' },
  approved: { label: '已通过', variant: 'success' },
  rejected: { label: '未通过', variant: 'error' }
};

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status || '未知', variant: 'neutral' };
  return <Badge label={meta.label} variant={meta.variant} />;
}

function formatTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString('zh-CN', { hour12: false });
}

function AuthForm({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    username: '',
    password: '',
    name: '',
    nickname: '',
    graduation_year: '2026'
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const update = key => value => setForm(current => ({ ...current, [key]: value }));

  const switchMode = nextMode => {
    setMode(nextMode);
    setError('');
  };

  const submit = async event => {
    event.preventDefault();
    setError('');

    const username = form.username.trim();
    const password = form.password;
    if (!username || !password) {
      setError('请填写用户名和密码');
      return;
    }

    let body;
    if (mode === 'register') {
      const name = form.name.trim();
      const graduationYear = Number(form.graduation_year);
      if (!USERNAME_PATTERN.test(username)) {
        setError('用户名需为 3–32 位字母、数字、下划线、点或连字符');
        return;
      }
      if (password.length < 8 || password.length > 72) {
        setError('密码需为 8–72 位');
        return;
      }
      if (!name) {
        setError('请填写姓名');
        return;
      }
      if (!Number.isInteger(graduationYear)) {
        setError('请选择毕业年份');
        return;
      }
      body = {
        username,
        password,
        name,
        nickname: form.nickname.trim(),
        graduation_year: graduationYear
      };
    } else {
      body = { username, password };
    }

    setSubmitting(true);
    try {
      const result = await api(`/api/user/${mode === 'register' ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(body)
      });
      if (!result.success) throw new Error(result.message || '操作失败');
      setUserToken(result.token);
      onAuthenticated(result.user);
    } catch (authError) {
      setError(authError.message || '操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="account-auth">
      <Card padding={4} className="account-auth-card">
        <TabList value={mode} onChange={switchMode} hasDivider layout="fill">
          <Tab value="login" label="登录" />
          <Tab value="register" label="注册" />
        </TabList>

        <form className="account-form" onSubmit={submit}>
          <TextInput
            label="用户名"
            value={form.username}
            onChange={update('username')}
            placeholder="3–32 位字母、数字、下划线、点或连字符"
            autoComplete="username"
            isRequired
          />
          <TextInput
            label="密码"
            type="password"
            value={form.password}
            onChange={update('password')}
            placeholder={mode === 'register' ? '8–72 位' : '请输入密码'}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            isRequired
          />
          {mode === 'register' && (
            <>
              <TextInput
                label="姓名"
                value={form.name}
                onChange={update('name')}
                placeholder="用于申请证书的姓名"
                autoComplete="name"
                isRequired
              />
              <TextInput
                label="昵称"
                value={form.nickname}
                onChange={update('nickname')}
                placeholder="可选"
                autoComplete="nickname"
                isOptional
              />
              <Selector
                label="毕业年份"
                value={form.graduation_year}
                options={GRADUATION_YEARS}
                onChange={update('graduation_year')}
                isRequired
              />
            </>
          )}

          {error && (
            <Banner
              status="error"
              title={mode === 'register' ? '注册失败' : '登录失败'}
              description={error}
              isDismissable
              onDismiss={() => setError('')}
            />
          )}

          <Button
            type="submit"
            label={mode === 'register' ? '注册并登录' : '登录'}
            variant="primary"
            isLoading={submitting}
            width="100%"
          />
        </form>

        <p className="account-auth-note">
          注册后即可提交证书申请，并在本页查看审核状态与证书防伪码。
          本站为非官方网站，证书仅作纪念与学习记录。
        </p>
      </Card>
    </div>
  );
}

function ApplicationItem({ application }) {
  const {
    apply_code: applyCode,
    division,
    contest,
    season,
    score,
    cutoff,
    status,
    reject_reason: rejectReason,
    ai_error: aiError,
    verify_code: verifyCode,
    champion_verify_code: championVerifyCode,
    created_at: createdAt
  } = application;

  return (
    <Card padding={4} className="account-application">
      <div className="account-application-head">
        <div>
          <span className="mono-label">{applyCode}</span>
          <h3 className="account-application-title">{division} · {contest}</h3>
          <p className="account-application-sub">{season}</p>
        </div>
        <StatusBadge status={status} />
      </div>

      <dl className="account-application-meta">
        <div>
          <dt>分数 / 晋级线</dt>
          <dd>{score} / {cutoff}</dd>
        </div>
        <div>
          <dt>提交时间</dt>
          <dd>{formatTime(createdAt)}</dd>
        </div>
      </dl>

      {status === 'pending' && (
        <p className="account-status-note">AI 正在审核，审核完成后会自动更新状态。</p>
      )}

      {status === 'manual' && (
        <p className="account-status-note">{aiError || '需要管理员复核'}</p>
      )}

      {status === 'rejected' && (
        <p className="account-status-note is-error">{rejectReason || '申请未通过'}</p>
      )}

      {status === 'approved' && verifyCode && (
        <div className="account-codes">
          <div className="account-code-row">
            <span className="account-code-label">晋级证书防伪码</span>
            <a className="account-code" href={`#/award?code=${encodeURIComponent(verifyCode)}`}>
              {verifyCode}
            </a>
          </div>
          {championVerifyCode && (
            <div className="account-code-row">
              <span className="account-code-label">冠军证书防伪码</span>
              <a className="account-code" href={`#/award?code=${encodeURIComponent(championVerifyCode)}`}>
                {championVerifyCode}
              </a>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

export default function AccountPage({ navigate, route }) {
  const { user, setUser, loading, error: sessionError } = useCurrentUser();
  const [applications, setApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [applicationsError, setApplicationsError] = useState('');
  const [authError, setAuthError] = useState('');
  const [sessionDismissed, setSessionDismissed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [accountNotice, setAccountNotice] = useState('');
  const focusView = route?.params?.get('view') || '';
  const focusProfile = focusView === 'profile';

  useEffect(() => {
    if (!focusProfile || !user) return;
    document.getElementById('profile')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [focusProfile, user]);

  useEffect(() => {
    if (!user) {
      setApplications([]);
      setApplicationsLoading(false);
      return undefined;
    }

    let alive = true;
    setApplicationsLoading(true);
    setApplicationsError('');
    api('/api/user/applications')
      .then(result => {
        if (!alive) return;
        setApplications(result.applications || []);
        if (result.user) setUser(result.user);
      })
      .catch(loadError => {
        if (!alive) return;
        if (loadError.status === 401) {
          setUserToken('');
          setAuthError('登录状态已失效，请重新登录');
          setSessionDismissed(false);
          setUser(null);
        } else {
          setApplicationsError(loadError.message || '申请记录读取失败');
        }
      })
      .finally(() => {
        if (alive) setApplicationsLoading(false);
      });

    return () => { alive = false; };
  }, [user?.id, setUser]);

  const logout = async () => {
    setLoggingOut(true);
    try {
      await api('/api/logout', { method: 'POST' });
    } catch {
      // Local sign-out still proceeds if the server session already expired.
    } finally {
      setUserToken('');
      setUser(null);
      setApplications([]);
      setApplicationsError('');
      setLoggingOut(false);
    }
  };

  const onAuthenticated = nextUser => {
    setAuthError('');
    setAccountNotice('');
    setSessionDismissed(true);
    setUser(nextUser);
  };

  const openDeleteDialog = () => {
    setDeletePassword('');
    setDeleteError('');
    setDeleteOpen(true);
  };

  const closeDeleteDialog = () => {
    if (deleteBusy) return;
    setDeleteOpen(false);
    setDeletePassword('');
    setDeleteError('');
  };

  const deleteAccount = async () => {
    setDeleteError('');
    if (!deletePassword) {
      setDeleteError('请输入当前密码');
      return;
    }

    setDeleteBusy(true);
    try {
      const result = await api('/api/user/account', {
        method: 'DELETE',
        body: JSON.stringify({ password: deletePassword })
      });
      if (result && result.success === false) {
        throw new Error(result.message || '账户注销失败');
      }
      setUserToken('');
      setUser(null);
      setApplications([]);
      setApplicationsError('');
      setDeleteOpen(false);
      setDeletePassword('');
      setAccountNotice('账户已注销');
    } catch (deleteFailure) {
      setDeleteError(deleteFailure.message || '账户注销失败');
    } finally {
      setDeleteBusy(false);
    }
  };

  const dismissSessionNotice = () => {
    setSessionDismissed(true);
    setAuthError('');
  };

  if (loading) {
    return (
      <div className="page account-page">
        <div className="account-loading"><Spinner label="正在读取账户" size="lg" /></div>
      </div>
    );
  }

  return (
    <div className="page account-page">
      <div className="page-heading">
        <div className="eyebrow"><span /> 账户中心</div>
        <h1>{user ? '我的账户' : '登录账户'}</h1>
        <p>
          {user
            ? '管理账户信息，查看每一份申请的审核状态与证书防伪码。'
            : '登录或注册账户，提交证书申请并跟踪审核进度。'}
        </p>
      </div>

      {accountNotice && !user && (
        <div className="account-session-banner">
          <Banner
            status="success"
            title="账户已注销"
            description="你的账户、申请记录与附件已删除。已签发证书的防伪码仍保留，用于防伪验证。"
            isDismissable
            onDismiss={() => setAccountNotice('')}
          />
        </div>
      )}

      {((!user && sessionError && !sessionDismissed) || authError) && (
        <div className="account-session-banner">
          <Banner
            status="warning"
            title="登录状态"
            description={authError || sessionError}
            isDismissable
            onDismiss={dismissSessionNotice}
          />
        </div>
      )}

      {!user ? (
        <AuthForm onAuthenticated={onAuthenticated} />
      ) : (
        <div className="account-layout">
          <aside className="account-aside" id="profile">
            <Card padding={4} className="account-card">
              <div className="account-card-head">
                <div>
                  <span className="account-avatar" aria-hidden="true"><UserRound size={20} /></span>
                  <h2 className="account-name">{user.name}</h2>
                  <p className="account-handle">@{user.username}</p>
                </div>
                <Badge label={user.division} variant="info" />
              </div>

              <dl className="account-meta">
                <div>
                  <dt>昵称</dt>
                  <dd>{user.nickname || '未设置'}</dd>
                </div>
                <div>
                  <dt>毕业年份</dt>
                  <dd>{user.graduation_year}</dd>
                </div>
                <div>
                  <dt>可申请组别</dt>
                  <dd className={user.next_division ? '' : 'is-empty'}>
                    {user.next_division || '已是 Platinum，没有更高组别'}
                  </dd>
                </div>
              </dl>

              <div className="account-actions">
                <Button
                  label="申请证书"
                  variant="primary"
                  icon={<ArrowRight size={16} />}
                  onClick={() => navigate('apply')}
                  width="100%"
                />
                <Button
                  label="退出登录"
                  variant="secondary"
                  icon={<LogOut size={16} />}
                  onClick={logout}
                  isLoading={loggingOut}
                  width="100%"
                />
              </div>

              <div className="account-danger">
                <h3>危险操作</h3>
                <p>注销账户会删除你的账户、申请记录与全部附件，且无法恢复。已签发证书的防伪码会保留。</p>
                <Button
                  label="注销账户"
                  variant="destructive"
                  icon={<Trash2 size={16} />}
                  onClick={openDeleteDialog}
                  width="100%"
                />
              </div>
            </Card>
          </aside>

          <section className="account-main" id="certificates">
            <div className="account-section-head">
              <h2>我的申请</h2>
              <span>{applications.length} 条记录</span>
            </div>

            {applicationsError && (
              <div className="account-applications-banner">
                <Banner
                  status="error"
                  title="申请记录读取失败"
                  description={applicationsError}
                  isDismissable
                  onDismiss={() => setApplicationsError('')}
                />
              </div>
            )}

            {applicationsLoading ? (
              <div className="account-loading"><Spinner label="正在读取申请记录" size="lg" /></div>
            ) : applications.length === 0 ? (
              <Card padding={5} className="account-empty">
                <EmptyState
                  title="还没有申请记录"
                  description="提交第一份证书申请后，审核状态与防伪码会显示在这里。"
                  icon={<UserRound size={28} />}
                  actions={(
                    <Button
                      label="申请证书"
                      variant="primary"
                      onClick={() => navigate('apply')}
                    />
                  )}
                />
              </Card>
            ) : (
              <div className="account-list">
                {applications.map(application => (
                  <ApplicationItem key={application.apply_code} application={application} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <Dialog
        isOpen={deleteOpen}
        onOpenChange={open => { if (!open) closeDeleteDialog(); }}
        width={520}
        purpose="form"
      >
        <Layout
          header={(
            <DialogHeader
              title="注销账户"
              subtitle="此操作不可撤销"
              onOpenChange={open => { if (!open) closeDeleteDialog(); }}
              hasDivider
            />
          )}
          content={(
            <LayoutContent padding={4}>
              <VStack gap={3}>
                <p className="dialog-copy">
                  注销后，你的账户、申请记录与全部附件将被删除，且无法恢复。
                  已签发证书的防伪码会保留，用于防伪验证与历史查询。
                </p>
                <TextInput
                  label="当前密码"
                  type="password"
                  value={deletePassword}
                  onChange={setDeletePassword}
                  placeholder="输入当前密码以确认注销"
                  autoComplete="current-password"
                  isRequired
                />
                {deleteError && (
                  <Banner
                    status="error"
                    title="无法注销"
                    description={deleteError}
                    isDismissable
                    onDismiss={() => setDeleteError('')}
                  />
                )}
              </VStack>
            </LayoutContent>
          )}
          footer={(
            <LayoutFooter hasDivider>
              <HStack gap={2} hAlign="end">
                <Button label="取消" variant="secondary" onClick={closeDeleteDialog} isDisabled={deleteBusy} />
                <Button
                  label={deleteBusy ? '正在注销' : '确认注销'}
                  variant="destructive"
                  icon={deleteBusy ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />}
                  isDisabled={deleteBusy}
                  onClick={deleteAccount}
                />
              </HStack>
            </LayoutFooter>
          )}
        />
      </Dialog>
    </div>
  );
}

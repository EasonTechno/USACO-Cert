import React, { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  BadgeCheck,
  ScrollText,
  Copy,
  Crown,
  Link2,
  Search,
  ShieldCheck
} from 'lucide-react';
import CertificatePreview from '../components/CertificatePreview.jsx';
import { loadCertificateSet } from '../lib/api.js';
import {
  divisionPath,
  verificationUrl
} from '../lib/certificate.js';

function formatIssuedAt(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('zh-CN');
}

export default function VerifyPage({ route, navigate, toast }) {
  const [code, setCode] = useState(route.params.get('code') || '');
  const [records, setRecords] = useState(null);
  const [selected, setSelected] = useState('advancement');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = async (raw = code) => {
    setLoading(true);
    setError('');
    try {
      const bundle = await loadCertificateSet(raw);
      setRecords({ advancement: bundle.advancement, champion: bundle.champion });
      setSelected(bundle.entryKind);
      setCode(bundle.code);
      const entry = bundle.entryKind === 'champion' ? bundle.champion : bundle.advancement;
      toast({
        body: entry?.revoked ? '验证完成：证书已撤销' : '证书验证通过',
        type: entry?.revoked ? 'error' : 'success'
      });
      navigate('award', { code: bundle.code });
    } catch (loadError) {
      setRecords(null);
      setError(loadError.message || '验证失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = route.params.get('code');
    if (initial) load(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params.get('code')]);

  const certificate = records
    ? (selected === 'champion' ? records.champion : records.advancement)
    : null;
  const promotion = certificate ? divisionPath(certificate.division) : null;
  const isRevoked = Boolean(certificate?.revoked);

  const copyLink = async () => {
    await navigator.clipboard.writeText(verificationUrl(certificate.verify_code));
    toast({ body: '验证链接已复制', type: 'success' });
  };

  return (
    <div className="page">
      <div className="page-heading">
        <div className="eyebrow"><span /> AWARD LOOKUP</div>
        <h1>成绩查询</h1>
        <p>输入晋级证书或冠军证书的防伪码，即可打开对应成绩档案、核对官方名次并导出证书。</p>
      </div>

      <Card padding={4} className="lookup-card">
        <div className="lookup-row">
          <TextInput
            label="防伪码"
            value={code}
            onChange={value => setCode(value.toUpperCase())}
            placeholder="USACO-XXXX-XXXX-XXXX"
            onKeyDown={event => {
              if (event.key === 'Enter') load();
            }}
          />
          <Button
            label={loading ? '查询中' : '查询成绩'}
            variant="primary"
            icon={<Search size={16} />}
            isDisabled={loading}
            onClick={() => load()}
          />
        </div>
        <div className="verify-hints">
          <span><ShieldCheck size={14} /> 防伪码不包含姓名与成绩信息</span>
          <span><BadgeCheck size={14} /> 验证次数会被记录</span>
        </div>
      </Card>

      {error && (
        <div className="inline-stack">
          <Banner status="error" title="验证失败" description={error} isDismissable onDismiss={() => setError('')} />
        </div>
      )}

      {certificate && (
        <div className="verify-layout">
          <div className="verify-main">
            <div className={`verify-status${isRevoked ? ' is-revoked' : ''}`}>
              <div className="verify-status-mark">
                {isRevoked ? <ShieldCheck size={20} /> : <BadgeCheck size={20} />}
              </div>
              <div>
                <strong>{isRevoked ? '证书已撤销' : '验证通过 · 证书有效'}</strong>
                <span>
                  {isRevoked
                    ? certificate.revoke_reason || '该证书已被管理员撤销，不能作为有效记录使用。'
                    : '防伪码与证书档案一致。此验证为本站独立记录，不代表 USACO 官方认证。'}
                </span>
              </div>
              <Badge label={isRevoked ? 'REVOKED' : 'VALID'} variant={isRevoked ? 'error' : 'success'} />
            </div>

            {records.advancement && records.champion && (
              <div className="certificate-switch">
                <SegmentedControl
                  value={selected}
                  onChange={setSelected}
                  label="选择证书类型"
                  layout="hug"
                >
                  <SegmentedControlItem value="advancement" label="晋级证书" />
                  <SegmentedControlItem value="champion" label="冠军证书" />
                </SegmentedControl>
                <Badge label="该防伪码另含冠军证书" variant="yellow" icon={<Crown size={12} />} />
              </div>
            )}

            <CertificatePreview certificate={certificate} toast={toast} isRevoked={isRevoked} />
          </div>

          <aside className="verify-aside">
            <Card padding={4} className="aside-card">
              <Badge
                label={isRevoked ? 'REVOKED' : certificate.kind === 'champion' ? 'CHAMPION' : 'VERIFIED'}
                variant={isRevoked ? 'error' : certificate.kind === 'champion' ? 'yellow' : 'success'}
              />
              <h3>{certificate.name}</h3>
              <p>{certificate.school || 'Independent Candidate'}</p>
              <dl className="summary-list">
                <div><dt>晋级路径</dt><dd>{promotion.from} → {promotion.to}</dd></div>
                <div><dt>赛事</dt><dd>{certificate.contest}</dd></div>
                <div><dt>赛季</dt><dd>{certificate.season}</dd></div>
                <div><dt>分数</dt><dd>{certificate.score} / 1000</dd></div>
                <div><dt>颁发月份</dt><dd>{certificate.date}</dd></div>
                <div><dt>签发时间</dt><dd>{formatIssuedAt(certificate.created_at)}</dd></div>
                <div><dt>验证次数</dt><dd>{certificate.verified_count}</dd></div>
              </dl>
              <div className="verify-code-block">
                <span>VERIFICATION CODE</span>
                <strong>{certificate.verify_code}</strong>
              </div>
              <div className="verify-actions">
                <Button
                  label="复制验证链接"
                  variant="secondary"
                  size="sm"
                  icon={<Link2 size={14} />}
                  onClick={copyLink}
                />
                <Button
                  label="复制防伪码"
                  variant="ghost"
                  size="sm"
                  icon={<Copy size={14} />}
                  onClick={async () => {
                    await navigator.clipboard.writeText(certificate.verify_code);
                    toast({ body: '防伪码已复制', type: 'success' });
                  }}
                />
              </div>
            </Card>

            <Card padding={4} className="aside-card">
              <ScrollText size={20} />
              <h3>查看成绩档案</h3>
              <p>这一页会列出名次、赛事、赛季等完整信息，并附带可下载的证书。</p>
              <Button
                label="打开成绩档案"
                variant="secondary"
                size="sm"
                onClick={() => navigate('award', { code: certificate.verify_code })}
              />
            </Card>

            <div className="verification-note">
              <p>
                本站为独立个人项目，与 USACO 官方无隶属关系。证书经审核后签发，仅作学习记录、
                纪念与实体化展示，不作为升学、申请或评奖依据。
              </p>
              <Button label="查看网站声明" variant="ghost" size="sm" onClick={() => navigate('disclaimer')} />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

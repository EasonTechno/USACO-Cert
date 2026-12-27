import React, { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Spinner } from '@astryxdesign/core/Spinner';
import {
  ArrowLeft,
  BadgeCheck,
  Copy,
  Crown,
  ExternalLink,
  ShieldCheck,
  Trophy
} from 'lucide-react';
import CertificatePreview from '../components/CertificatePreview.jsx';
import { loadAward, loadAwardRank } from '../lib/api.js';
import { divisionPath, verificationUrl } from '../lib/certificate.js';

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('zh-CN');
}

export default function AwardPage({ route, navigate, toast }) {
  const code = route.params.get('code') || '';
  const [award, setAward] = useState(null);
  const [rank, setRank] = useState(null);
  const [championOfficial, setChampionOfficial] = useState(null);
  const [rankLoading, setRankLoading] = useState(false);
  const [selected, setSelected] = useState('advancement');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!code) return;
    let active = true;
    setLoading(true);
    setError('');
    loadAward(code)
      .then(result => {
        if (!active) return;
        setAward(result);
        setSelected(result.champion ? (code.toUpperCase() === result.champion.verify_code ? 'champion' : 'advancement') : 'advancement');
        setRankLoading(true);
        loadAwardRank(code)
          .then(value => {
            if (!active) return;
            setRank(value?.rank || null);
            setChampionOfficial(value?.champion_official || null);
          })
          .catch(() => {
            if (active) setRank({ available: false, matched: false });
          })
          .finally(() => {
            if (active) setRankLoading(false);
          });
      })
      .catch(loadError => {
        if (active) setError(loadError.message || '无法读取成绩记录');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  if (loading) {
    return (
      <div className="page award-page">
        <div className="award-loading"><Spinner label="正在读取成绩记录" size="lg" /></div>
      </div>
    );
  }

  if (error || !award) {
    return (
      <div className="page award-page">
        <div className="page-heading">
          <div className="eyebrow"><span /> AWARD RECORD</div>
          <h1>成绩档案</h1>
        </div>
        <Banner status="error" title="无法打开成绩档案" description={error || '防伪码无效'} />
        <div className="award-empty-actions">
          <Button label="返回成绩查询" variant="primary" icon={<ArrowLeft size={15} />} onClick={() => navigate('verify')} />
        </div>
      </div>
    );
  }

  const { advancement, champion } = award;
  const primary = advancement || champion;
  const certificate = selected === 'champion' && champion ? champion : advancement || champion;
  const promotion = divisionPath(primary.division);
  const revoked = Boolean(certificate.revoked);
  const hasBoth = Boolean(advancement && champion);
  const score = Number(primary.score);
  const cutoff = Number(primary.cutoff);
  const storedRank = Number.isInteger(primary.rank) && primary.rank > 0
    ? { rank: primary.rank, participants: primary.participants, source: 'manual' }
    : null;
  const publicRank = !storedRank && rank?.matched
    ? { rank: rank.rank, participants: rank.participants, source: 'public', url: rank.url }
    : null;
  const displayRank = storedRank || publicRank;

  const copy = async (value, body) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ body, type: 'success' });
    } catch {
      toast({ body: '复制失败，请手动选择文本', type: 'error' });
    }
  };

  return (
    <div className="page award-page">
      <div className="award-topbar">
        <Button label="返回成绩查询" variant="ghost" size="sm" icon={<ArrowLeft size={14} />} onClick={() => navigate('verify')} />
        <span className="award-topbar-code">RECORD {code.toUpperCase()}</span>
      </div>

      <div className="page-heading award-heading">
        <div className="eyebrow"><span /> AWARD RECORD</div>
        <h1>成绩档案</h1>
      </div>

      <Card padding={4} className="award-hero">
        <div className="award-identity">
          <div className="award-season">{primary.season} · {primary.contest}</div>
          <h2>{primary.name}</h2>
          <p>{primary.school || 'Independent Candidate'}</p>
          <div className="award-badges">
            <Badge label={`${primary.division.toUpperCase()} DIVISION`} variant="blue" />
            {champion && <Badge label="CHAMPION" variant="yellow" icon={<Crown size={12} />} />}
            <Badge
              label={revoked ? 'REVOKED' : 'VERIFIED'}
              variant={revoked ? 'error' : 'success'}
              icon={revoked ? <ShieldCheck size={12} /> : <BadgeCheck size={12} />}
            />
          </div>
        </div>

        <div className="award-metric">
          <span>SCORE</span>
          <strong>{score}</strong>
          <small>of 1000 · cutoff {cutoff}</small>
        </div>

        <div className="award-metric award-metric-rank">
          <span>{storedRank ? 'RANK' : 'PUBLIC LIST RANK'}</span>
          {rankLoading && !displayRank ? (
            <small>正在核对官方成绩…</small>
          ) : displayRank ? (
            <>
              <strong>#{displayRank.rank}</strong>
              <small>
                {displayRank.source === 'manual'
                  ? `of ${displayRank.participants || '—'} participants`
                  : `of ${displayRank.participants} public entries`}
              </small>
            </>
          ) : (
            <>
              <strong className="is-empty">—</strong>
              <small>{rank?.available ? '未列入公开成绩表' : '未录入名次'}</small>
            </>
          )}
        </div>
      </Card>

      {(storedRank || rank?.available) && (
        <div className="award-rank-note">
          <Trophy size={14} />
          <span>
            {storedRank
              ? '名次由签发方核对官方成绩后录入，同分按并列处理。'
              : rank?.matched
                ? `USACO 仅公开满分选手与部分美国选手名单，此名次只代表公开表内排序（同分并列）：${rank.official_name} · ${rank.official_score} 分。`
                : 'USACO 公开成绩表未列出该选手。非满分国际选手通常不会出现在公开表中，请以官方成绩通知为准。'}
          </span>
          {rank?.url && (
            <a href={rank.url} target="_blank" rel="noreferrer">
              官方公开表 <ExternalLink size={12} />
            </a>
          )}
        </div>
      )}

      <div className="award-layout">
        <div className="award-main">
          <Card padding={4} className="award-facts-card">
            <div className="award-section-head">
              <h3>成绩信息</h3>
            </div>
            <dl className="award-facts">
              <div><dt>晋级路径</dt><dd>{promotion.from} <i>→</i> {promotion.to}</dd></div>
              <div><dt>赛事场次</dt><dd>{primary.contest}</dd></div>
              <div><dt>赛季</dt><dd>{primary.season}</dd></div>
              <div><dt>分数线</dt><dd>{cutoff}</dd></div>
              <div><dt>颁发月份</dt><dd>{primary.date}</dd></div>
              <div><dt>签发时间</dt><dd>{formatDate(primary.created_at)}</dd></div>
              <div><dt>验证次数</dt><dd>{primary.verified_count}</dd></div>
              <div><dt>档案状态</dt><dd>{revoked ? '已撤销' : '有效'}</dd></div>
            </dl>
          </Card>

          <Card padding={4} className="award-cert-card">
            <div className="award-section-head">
              <h3>证书文件</h3>
              {hasBoth && (
                <SegmentedControl value={selected} onChange={setSelected} label="选择证书" layout="hug">
                  <SegmentedControlItem value="advancement" label="晋级证书" />
                  <SegmentedControlItem value="champion" label="冠军证书" />
                </SegmentedControl>
              )}
            </div>
            {champion && (
              <div className={`award-official${championOfficial?.matched ? ' is-matched' : ''}`}>
                {championOfficial?.matched ? <BadgeCheck size={16} /> : <ShieldCheck size={16} />}
                <div>
                  <strong>
                    {rankLoading && !championOfficial
                      ? '正在核对 USACO 公开成绩表'
                      : championOfficial?.matched
                        ? '官方公开名单已匹配'
                        : '未出现在官方公开名单'}
                  </strong>
                  <span>
                    {championOfficial?.matched
                      ? `${championOfficial.name || primary.name} · ${championOfficial.score} 分，冠军条件成立。`
                      : '公开表只含部分认证选手；未出现在表中不代表证书无效，请以审核材料为准。'}
                  </span>
                </div>
                {championOfficial?.url && (
                  <a href={championOfficial.url} target="_blank" rel="noreferrer">
                    查看 <ExternalLink size={12} />
                  </a>
                )}
              </div>
            )}
            <CertificatePreview certificate={certificate} toast={toast} isRevoked={revoked} />
          </Card>
        </div>

        <aside className="award-aside">
          <Card padding={4} className="award-code-card">
            <div className="award-section-head">
              <h3>防伪码</h3>
              <Badge label="VERIFIED RECORD" variant={revoked ? 'error' : 'success'} />
            </div>
            {[advancement, champion].filter(Boolean).map(item => (
              <div className="award-code-row" key={item.verify_code}>
                <div>
                  <span>{item.kind === 'champion' ? 'CHAMPION CERTIFICATE' : 'ADVANCEMENT CERTIFICATE'}</span>
                  <code>{item.verify_code}</code>
                </div>
                <Button
                  label="复制"
                  variant="ghost"
                  size="sm"
                  icon={<Copy size={13} />}
                  onClick={() => copy(item.verify_code, '防伪码已复制')}
                />
              </div>
            ))}
            <Button
              label="复制成绩页链接"
              variant="secondary"
              size="sm"
              onClick={() => copy(verificationUrl(primary.verify_code), '成绩页链接已复制')}
            />
          </Card>

          <Card padding={4} className="award-note-card">
            <ShieldCheck size={20} />
            <h3>独立记录声明</h3>
            <p>
              本站不是 USACO 官方网站。证书经本站审核后签发，仅作学习记录、纪念与实体化展示，
              不作为升学、申请、评奖或简历依据。
            </p>
            <Button label="查看网站声明" variant="ghost" size="sm" onClick={() => navigate('disclaimer')} />
          </Card>
        </aside>
      </div>

      {revoked && (
        <Banner
          status="error"
          title="该证书已撤销"
          description={certificate.revoke_reason || '管理员已撤销此证书，档案仍保留用于查询。'}
        />
      )}
    </div>
  );
}

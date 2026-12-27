import React from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import {
  ArrowRight,
  BadgeCheck,
  Crown,
  Download,
  Medal,
  ScanLine,
  ShieldCheck,
  Sparkles
} from 'lucide-react';

const STEPS = [
  { index: '01', title: '注册账户', copy: '填写姓名、昵称和毕业年份，账户会记录当前等级。' },
  { index: '02', title: '提交成绩', copy: '登录后只需上传成绩截图，组别由账户等级自动决定。' },
  { index: '03', title: 'AI 审核与下载', copy: 'AI 核对组别与分数，通过后自动签发，可在我的申请里下载。' }
];

export default function HomePage({ navigate }) {
  return (
    <div className="page home-page">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span />
            USACO CERTIFICATE CENTER
          </div>
          <h1>USACO 晋级证书与满分冠军证书</h1>
          <p className="hero-lead">
            Silver、Gold、Platinum 三个组别都可以申请。晋级证书标明从哪个组别升上来；
            Gold 与 Platinum 的满分成绩另外发一张冠军证书。
          </p>
          <div className="hero-actions">
            <Button
              label="申请证书"
              variant="primary"
              icon={<ArrowRight size={16} />}
              onClick={() => navigate('apply')}
            />
            <Button
              label="验证防伪码"
              variant="secondary"
              icon={<ScanLine size={16} />}
              onClick={() => navigate('verify')}
            />
          </div>
          <div className="hero-trust">
            <span><ShieldCheck size={15} /> 独立防伪码</span>
            <span><Download size={15} /> A4 PNG / PDF</span>
            <span><Sparkles size={15} /> AI 自动审核</span>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-document champion-preview-card">
            <div className="mini-card-top">
              <span>CHAMPION EDITION</span>
              <Crown size={16} />
            </div>
            <div className="mini-seal">
              <span>#1</span>
              <small>RANK · PERFECT SCORE</small>
            </div>
            <strong>Certificate of Excellence</strong>
            <p>Gold Division · Perfect Score</p>
            <div className="mini-card-code">USACO · CHAMPION</div>
          </div>
          <div className="hero-document advancement-preview-card">
            <div className="mini-card-top">
              <span>UNOFFICIAL CERTIFICATE</span>
              <Medal size={16} />
            </div>
            <div className="mini-path">
              <span>Silver</span>
              <i>→</i>
              <span>Gold</span>
            </div>
            <strong>Certificate of Advancement</strong>
            <p>2025–2026 Season · US Open</p>
            <div className="mini-signatures">
              <span />
              <span />
            </div>
          </div>
        </div>
      </section>

      <section className="credential-strip">
        <div>
          <strong>3</strong>
          <span>可申请组别</span>
        </div>
        <div>
          <strong>2</strong>
          <span>证书类型</span>
        </div>
        <div>
          <strong>1000</strong>
          <span>满分线</span>
        </div>
        <div>
          <strong>A4</strong>
          <span>PNG / PDF 导出</span>
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span /> CREDENTIAL SYSTEM</div>
            <h2>两张证书，记的内容不一样。</h2>
          </div>
          <p>
            晋级证书写明从哪个组别升到哪个组别；冠军证书只发给 Gold 和 Platinum 的满分成绩。
            两张证书各有独立防伪码。
          </p>
        </div>

        <div className="feature-grid">
          <Card padding={4} className="feature-card">
            <span className="feature-icon"><BadgeCheck size={20} /></span>
            <Badge label="ADVANCEMENT" variant="blue" />
            <h3>晋级证书</h3>
            <p>证书上写明晋级路径，例如 Silver → Gold，而不只是组别名。</p>
            <div className="feature-path">Bronze <i>→</i> Silver <i>→</i> Gold <i>→</i> Platinum</div>
          </Card>
          <Card padding={4} className="feature-card feature-card-champion">
            <span className="feature-icon"><Crown size={20} /></span>
            <Badge label="CHAMPION" variant="yellow" />
            <h3>满分冠军证书</h3>
            <p>Gold 或 Platinum 拿到 1000 分时额外签发，编号独立，可以单独验证。</p>
            <div className="feature-path">Laurel · Perfect Score · Champion Edition</div>
          </Card>
          <Card padding={4} className="feature-card">
            <span className="feature-icon"><ScanLine size={20} /></span>
            <Badge label="VERIFICATION" variant="green" />
            <h3>在线验证</h3>
            <p>输入防伪码核对真伪，也可以扫码打开对应的成绩档案页。</p>
            <div className="feature-path">Verify · Award Record · Download</div>
          </Card>
        </div>
      </section>

      <section className="path-section">
        <div className="path-copy">
          <div className="eyebrow"><span /> DIVISION PATH</div>
          <h2>证书上的奖项写的是晋级路径。</h2>
          <p>
            Silver 证书代表 Bronze → Silver，Gold 证书代表 Silver → Gold，
            Platinum 证书代表 Gold → Platinum。晋级路径会印在证书正文与信息栏中。
          </p>
          <div className="path-note">
            <Crown size={18} />
            <div>
              <strong>Gold / Platinum 满分</strong>
              <span>同时获得 Champion Certificate，拥有另一个独立防伪码。</span>
            </div>
          </div>
        </div>
        <div className="path-ladder">
          {['Bronze', 'Silver', 'Gold', 'Platinum'].map((division, index) => (
            <div className={`path-step${index === 0 ? ' is-base' : ''}`} key={division}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <strong>{division}</strong>
              {(division === 'Gold' || division === 'Platinum') && <Crown size={15} />}
            </div>
          ))}
        </div>
      </section>

      <section className="section-block process-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span /> HOW IT WORKS</div>
            <h2>申请流程</h2>
          </div>
        </div>
        <div className="step-grid">
          {STEPS.map(step => (
            <div className="step-card" key={step.index}>
              <span className="step-index">{step.index}</span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </div>
          ))}
        </div>
        <div className="section-cta">
          <div>
            <strong>注册后就能申请。</strong>
            <span>每次申请只需提交成绩材料，结果会出现在「我的申请」里。</span>
          </div>
          <Button
            label="开始申请"
            variant="primary"
            icon={<ArrowRight size={16} />}
            onClick={() => navigate('apply')}
          />
        </div>
      </section>
    </div>
  );
}

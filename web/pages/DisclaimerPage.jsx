import React from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { ArrowLeft, BadgeCheck, ShieldCheck } from 'lucide-react';

export default function DisclaimerPage({ navigate }) {
  return (
    <div className="page narrow-page disclaimer-page">
      <div className="page-heading">
        <div className="eyebrow"><span /> SITE DISCLAIMER</div>
        <h1>网站声明</h1>
        <p>关于本站性质、证书效力与审核方式的说明。</p>
      </div>

      <Banner
        status="warning"
        title="非官方网站"
        description="本站是独立的个人项目，与美国计算机奥林匹克竞赛（USACO）官方无隶属关系，也不是官方认证平台。"
      />

      <div className="disclaimer-grid">
        <Card padding={4} className="disclaimer-card">
          <Badge label="CERTIFICATE STATUS" variant="blue" icon={<BadgeCheck size={12} />} />
          <h2>证书经审核后签发</h2>
          <p>
            本站颁发的全部证书均经过审核后签发，用于记录学习经历、纪念与实体化展示。
            提交的材料先由 AI 核对组别与分数，无法确认的申请转人工复核。
            证书上的成绩信息由申请人提供并经审核，但不替代 USACO 官方成绩记录。
          </p>
        </Card>

        <Card padding={4} className="disclaimer-card">
          <Badge label="NOT FOR ADMISSIONS" variant="neutral" icon={<ShieldCheck size={12} />} />
          <h2>不作为升学或申请依据</h2>
          <p>
            本站证书不作为任何升学、申请、评奖、履历认定或其他官方用途的依据。
            如需证明 USACO 成绩，请以 USACO 官方记录为准。
          </p>
        </Card>
      </div>

      <Card padding={4} className="disclaimer-card disclaimer-detail">
        <h2>如何识别本站证书</h2>
        <ul>
          <li>证书正文保留 <strong>Unofficial Certificate</strong> 标识，用于与官方文件区分。</li>
          <li>每张证书拥有独立防伪码，可在本站“成绩查询”页面验证。</li>
          <li>已撤销证书会在验证页明确标注，不能作为有效记录使用。</li>
          <li>冠军证书仅作为满分成绩的纪念版本，不构成任何额外官方荣誉。</li>
        </ul>
        <p className="disclaimer-privacy-link">
          本站如何收集、使用与保存你的信息，请参阅
          {' '}
          <a href="#/privacy">《隐私政策》</a>。
        </p>
        <div className="disclaimer-actions">
          <Button label="返回上一页" variant="ghost" icon={<ArrowLeft size={14} />} onClick={() => window.history.back()} />
          <Button label="验证证书" variant="primary" onClick={() => navigate('verify')} />
        </div>
      </Card>
    </div>
  );
}

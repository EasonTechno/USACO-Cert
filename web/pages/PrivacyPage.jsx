import React from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { ArrowLeft, Bot, Clock3, Database, Scale, ShieldCheck, UserRound } from 'lucide-react';

export default function PrivacyPage({ navigate }) {
  return (
    <div className="page narrow-page privacy-page">
      <div className="page-heading">
        <div className="eyebrow"><span /> PRIVACY POLICY</div>
        <h1>隐私政策</h1>
        <p>说明本站收集哪些信息、如何使用与保存，以及你对自己信息的处理权利。</p>
      </div>

      <Banner
        status="info"
        title="非官方网站"
        description="本站是独立的个人项目，与美国计算机奥林匹克竞赛（USACO）官方无隶属关系。本政策仅适用于本站，不适用于 USACO 官方网站。"
      />

      <div className="privacy-meta">
        <span>生效日期：2026 年 12 月 1 日</span>
        <span>适用站点：cert.imnzak.cn</span>
      </div>

      <Card padding={4} className="disclaimer-card privacy-card">
        <Badge label="WHAT WE COLLECT" variant="blue" icon={<Database size={12} />} />
        <h2>一、我们收集的内容</h2>
        <ul className="privacy-list">
          <li><strong>账户信息</strong>：姓名、昵称、毕业年份、用户名与密码（密码仅以哈希形式保存）。</li>
          <li><strong>申请信息</strong>：学校 / 机构、赛事场次、赛季、颁发月份、晋级分数线与选手分数。</li>
          <li><strong>证明材料</strong>：你主动上传的成绩截图、成绩页或 PDF 附件。</li>
          <li><strong>业务记录</strong>：申请审核状态、审核结果、证书记录与防伪码、签发与撤销时间。</li>
          <li><strong>技术信息</strong>：登录会话令牌，用于维持登录状态；本站不采集广告标识。</li>
        </ul>
      </Card>

      <Card padding={4} className="disclaimer-card privacy-card">
        <Badge label="HOW WE USE IT" variant="neutral" icon={<UserRound size={12} />} />
        <h2>二、信息用途</h2>
        <ul className="privacy-list">
          <li>创建账户、登录并确认你的身份。</li>
          <li>核对申请信息，签发证书并生成防伪码。</li>
          <li>提供证书验证、下载与「我的申请」记录查询。</li>
          <li>处理撤销、注销等后续请求，并防止重复申请与滥用。</li>
        </ul>
        <p className="privacy-note">我们不会将你的信息用于广告投放，也不会出售你的个人信息。</p>
      </Card>

      <Card padding={4} className="disclaimer-card privacy-card">
        <Badge label="AI REVIEW" variant="yellow" icon={<Bot size={12} />} />
        <h2>三、AI 自动审核与第三方模型服务</h2>
        <p>
          提交申请后，系统会把成绩截图、赛事场次、赛季、分数线与分数发送给第三方大模型服务，
          用于自动核对组别与分数。该服务默认通过 OpenAI 兼容接口调用，服务器可能位于中国境外，
          因此相关数据可能发生跨境传输。无法自动确认的申请会转人工复核。
        </p>
        <p className="privacy-note">
          如果你不同意将成绩截图发送给第三方模型服务，请不要提交申请；你也可以仅上传不含个人敏感信息的成绩页截图。
        </p>
      </Card>

      <Card padding={4} className="disclaimer-card privacy-card">
        <Badge label="RETENTION" variant="neutral" icon={<Clock3 size={12} />} />
        <h2>四、保存期限</h2>
        <ul className="privacy-list">
          <li><strong>申请附件</strong>：自提交之日起保存 90 天，逾期自动清理。</li>
          <li><strong>申请记录与证书数据</strong>：证书记录长期保留，用于防伪码验证与证书查询。</li>
          <li><strong>账户信息</strong>：在账户存续期间保存；注销后按第五部分处理。</li>
        </ul>
      </Card>

      <Card padding={4} className="disclaimer-card privacy-card">
        <Badge label="YOUR RIGHTS" variant="blue" icon={<Scale size={12} />} />
        <h2>五、你的权利</h2>
        <ul className="privacy-list">
          <li><strong>查询</strong>：登录后可在「我的申请」查看账户信息、申请与证书记录。</li>
          <li><strong>更正</strong>：如需更正姓名等信息，可联系站点维护者处理。</li>
          <li><strong>注销并删除</strong>：在「我的账户」页面选择「注销账户」，输入当前密码确认后，账户、申请记录与全部附件将被删除。</li>
          <li><strong>例外</strong>：已签发证书的防伪码与必要证书字段会保留，用于防伪验证与历史查询，无法随账户一并删除。</li>
        </ul>
      </Card>

      <Card padding={4} className="disclaimer-card privacy-card">
        <Badge label="MINORS" variant="neutral" icon={<ShieldCheck size={12} />} />
        <h2>六、未成年人</h2>
        <p>
          未满 18 周岁的用户应在监护人知情并同意的前提下注册与提交申请。
          监护人如发现未成年人未经同意提交了信息，可联系站点维护者要求删除。
        </p>
      </Card>

      <Card padding={4} className="disclaimer-card privacy-card">
        <Badge label="CONTACT" variant="neutral" icon={<ShieldCheck size={12} />} />
        <h2>七、联系方式</h2>
        <p>
          如对本政策有疑问，或需要查询、更正、删除你的信息，请联系站点维护者 EasonZhao，
          或在站内提交说明。我们会在合理期限内答复。
        </p>
      </Card>

      <Card padding={4} className="disclaimer-card privacy-card">
        <h2>八、政策更新</h2>
        <p>
          本政策可能随功能调整而更新，更新后的版本会在本页公布并标注生效日期。
          继续使用本站即表示你接受更新后的政策。
        </p>
        <div className="disclaimer-actions">
          <Button label="返回上一页" variant="ghost" icon={<ArrowLeft size={14} />} onClick={() => window.history.back()} />
          <Button label="查看网站声明" variant="secondary" onClick={() => navigate('disclaimer')} />
        </div>
      </Card>
    </div>
  );
}

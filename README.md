<div align="center">

<img src="assets/banner.svg" alt="USACO Cert — USACO 成绩纪念证书" width="100%" />

<br/>

<img src="assets/icon.svg" alt="USACO Cert 简约线条图标" width="72" height="72" />

### USACO Cert · USACO 成绩纪念证书

**面向中文用户的 USACO 成绩纪念证书申请与验证站点（非官方）。**

<sub>Commemorative USACO certificates · apply · review · verify</sub>

<p>
  <img alt="web" src="https://img.shields.io/badge/web-React%2019%20%C2%B7%20Vite%208-7C6CF6?style=flat-square&labelColor=0B1020" />
  <img alt="api" src="https://img.shields.io/badge/api-Express%20%C2%B7%20JSON-22D3EE?style=flat-square&labelColor=0B1020" />
  <img alt="official" src="https://img.shields.io/badge/unofficial-commemorative%20only-F472B6?style=flat-square&labelColor=0B1020" />
  <img alt="matrix" src="https://img.shields.io/badge/Zak%20Matrix-contest%20ecosystem-818CF8?style=flat-square&labelColor=0B1020" />
</p>

<p>
  <a href="#-一句话定位">定位</a> ·
  <a href="#-特性">特性</a> ·
  <a href="#-界面">界面</a> ·
  <a href="#-技术栈">技术栈</a> ·
  <a href="#-快速开始">快速开始</a> ·
  <a href="#-隐私与合规">隐私</a> ·
  <a href="#-产品矩阵">产品矩阵</a>
</p>

</div>

---

> [!IMPORTANT]
> **非官方项目声明**：USACO Cert 与 USACO 官方无关。本站签发的证书仅供**纪念**，不作为任何升学、申请、奖项或简历凭据；证书文案明确标注 `Unofficial Certificate`。

## ✦ 一句话定位

> **USACO Cert 是面向中文用户的 USACO 成绩纪念证书申请与验证站点**：申请人注册账号后提交成绩与证据，管理员审核通过后签发可验证的纪念证书，支持在线验证、导出与批量打包。

## ✦ 特性

<table>
  <tr>
    <td width="50%" valign="top">📝 <b>申请与证据提交</b><br/>注册账号后填写成绩、组别与毕业年份，上传证据文件提交审核（文件仅管理员可读）。</td>
    <td width="50%" valign="top">🔍 <b>人工审核 + AI 辅助</b><br/>管理员后台审核签发；可选配置 AI 辅助审核（模型与地址可配置）。</td>
  </tr>
  <tr>
    <td width="50%" valign="top">🏅 <b>纪念证书签发</b><br/>Bronze → Silver / Silver → Gold / Gold → Platinum 晋级纪念证书；满分 1000 分另有 Champion 证书。</td>
    <td width="50%" valign="top">🔗 <b>可验证与导出</b><br/>每张证书带独立验证码与二维码；支持 jsPDF + html2canvas 导出 PDF / 图片及 JSZip 批量打包。</td>
  </tr>
  <tr>
    <td width="50%" valign="top">🎨 <b>证书视觉</b><br/>竖版证书：深蓝左轨、金色环徽、USACO 树形标志水印、金色衬线姓名与验证二维码。</td>
    <td width="50%" valign="top">🛡️ <b>隐私与合规</b><br/>证书数据与上传证据不进仓库；明确非官方与仅纪念用途。</td>
  </tr>
</table>

## ✦ 界面

<p align="center">
  <img src="docs/screenshots/certificate-mockup.svg" alt="USACO Cert 证书版式示意" width="82%" />
</p>
<p align="center"><sub>证书版式示意（非真实申请人数据）· 实际签约以站点生成结果为准</sub></p>

## ✦ 技术栈

- 前端：React + Vite，UI 基于 `@astryxdesign/core`（Stone 主题）
- 后端：Express（`server.js`），文件上传用 multer
- 数据：JSON 文件（`api/certs.json`），证据文件存于 `uploads/`
- 证书导出：jsPDF + html2canvas；批量打包：JSZip

## ✦ 目录结构

```
USACO-Cert/
├── web/              # React 前端源码（页面、组件、public 静态资源）
├── server.js         # Express API、静态托管、上传、签发、JSON 持久化
├── vite.config.mjs   # Vite 构建配置（root: web，输出到 dist/）
├── api/              # 本地数据（certs.json），不提交、不对外暴露
├── uploads/          # 申请人证据，仅管理员可读，不提交
├── dist/             # 生产构建产物（由 build 生成）
├── scripts/          # 运维脚本（如 backup.sh）
├── assets/           # 品牌 SVG 与 USACO 标志
├── docs/             # 部署、拆分与截图
└── package.json
```

## ✦ 快速开始

| 命令 | 说明 |
| --- | --- |
| `npm ci` | 安装依赖 |
| `npm run build` | 构建前端到 `dist/` |
| `npm start` | 需要时构建，然后在 `3002` 端口启动站点与 API |
| `npm run dev:web` | Vite 开发服务器，`/api` 代理到 `3002` |
| `npm run dev:api` | 仅启动 Express API |

环境变量参考 [`.env.example`](.env.example)（复制为 `.env` 后配置端口、管理员凭据、AI 审核配置）。生产部署、回滚与备份恢复见 [docs/DEPLOY.md](docs/DEPLOY.md)，仓库拆分说明见 [docs/REPO_SPLIT.md](docs/REPO_SPLIT.md)。

- 下载与发布：[GitHub Releases](https://github.com/EasonTechno/USACO-Cert/releases)（目前以源码部署为主，暂无预构建二进制）

## ✦ 隐私与合规

- **非官方**：本站与 USACO 官方无关，证书不具任何官方效力。
- **仅纪念**：证书不得用于升学、申请、奖项或简历声明；页面与证书均明确标注 `Unofficial Certificate`。
- **个人信息**：注册会收集姓名、昵称、毕业年份、组别等；申请会收集成绩与证据文件，仅用于审核与签发，管理员之外不可读取。
- **AI 传输**：自动审核可能将申请信息发送至配置的 AI 服务（`OPENAI_BASE_URL` / `AI_REVIEW_MODEL`）进行处理，请知悉。
- **仓库卫生**：`api/`、`uploads/`、`node_modules/`、`dist/` 已被 `.gitignore` 排除，真实数据与证据文件不会进入 GitHub。

## ✦ 产品矩阵

<p align="center"><img src="assets/matrix-overview.svg" alt="Zak 产品矩阵总览" width="100%" /></p>

| 层级 | 产品 | 一句话定位 | 发布 |
| --- | --- | --- | --- |
| 用户级 | [ZakChat](https://github.com/EasonTechno/ZakChat) | 独立即时通讯客户端（Android + Rust 服务端） | [Releases](https://github.com/EasonTechno/ZakChat/releases) |
| 用户级 | [ZakMusic](https://github.com/EasonTechno/ZakMusic) | 个人音乐应用 | [Releases](https://github.com/EasonTechno/ZakMusic/releases) |
| 用户级 | [ZakTodo](https://github.com/EasonTechno/ZakTodo) | 跨平台待办与日历（Android / iOS / Web + 服务端） | [Releases](https://github.com/EasonTechno/ZakTodo/releases) |
| 开发者级 | [LinkerFrame](https://github.com/EasonTechno/LinkerFrame) | 写一次后端页面逻辑，编译 React / Vue / Flutter 多端 UI | [Releases](https://github.com/EasonTechno/LinkerFrame/releases) |
| 竞赛生态 | [USACO AKer](https://github.com/EasonTechno/USACO-AKer) | USACO 竞赛备赛桌面工作台 | [Releases](https://github.com/EasonTechno/USACO-AKer/releases) |
| 竞赛生态 | **[USACO Cert](https://github.com/EasonTechno/USACO-Cert)** | USACO 成绩纪念证书申请与验证（非官方） | [Releases](https://github.com/EasonTechno/USACO-Cert/releases) |

> **归档（暂停维护）**：InstaBox · ZakAgent — 保留归档，不再更新。
> **发布渠道**：矩阵项目统一以 GitHub 为唯一发布渠道（源码 + Releases）；Gitee 仅保留私有归档，不再自动同步。
> 🌐 个人主页：[imnzak.cn](https://imnzak.cn) · 作者：[Eason Zhao (@EasonTechno)](https://github.com/EasonTechno)

## ✦ License

© 2026 Eason Zhao（[@EasonTechno](https://github.com/EasonTechno)）· 本项目暂未声明开源许可证，保留所有权利。
USACO 名称与标志归 USACO 官方所有；本项目为非官方纪念性质项目，不主张任何官方关联。

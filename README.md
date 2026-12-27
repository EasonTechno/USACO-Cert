<p align="center">
  <img src="assets/hero.png" alt="USACO Cert — USACO 成绩纪念证书（非官方）" width="100%" />
</p>

<p align="center">
  <a href="https://cert.imnzak.cn/"><b>访问 cert.imnzak.cn</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/EasonTechno/USACO-Cert"><b>GitHub 仓库</b></a>
  &nbsp;·&nbsp;
  <a href="https://imnzak.cn">imnzak.cn</a>
</p>

<p align="center"><sub>非官方项目 · 证书仅供纪念，不作为升学、申请、奖项或简历凭据</sub></p>

<p align="center">
  <img src="assets/screenshot.png" alt="USACO Cert 真实截图：证书中心官网首页" width="100%" />
</p>

<p align="center"><sub><b>产品矩阵</b> · <a href="https://github.com/EasonTechno/ZakChat">ZakChat</a> · <a href="https://github.com/EasonTechno/ZakMusic">ZakMusic</a> · <a href="https://github.com/EasonTechno/ZakTodo">ZakTodo</a> · <a href="https://github.com/EasonTechno/LinkerFrame">LinkerFrame</a> · <a href="https://github.com/EasonTechno/USACO-AKer">USACO AKer</a> · <b>USACO Cert</b></sub></p>

---

<details>
<summary><b>技术栈 · 快速开始 · 隐私与合规 · License</b></summary>

- **前端**：React 19 + Vite 8 · `@astryxdesign/core`（Stone 主题）
- **后端**：Express（`server.js`）· multer · JSON 存储（`api/certs.json`）· 证据存 `uploads/`
- **导出**：jsPDF + html2canvas · JSZip
- **线上站点**：[https://cert.imnzak.cn/](https://cert.imnzak.cn/)

```bash
npm ci
npm run build
npm start          # http://localhost:3002
```

- 非官方：与 USACO 官方无关，证书不具官方效力，仅作纪念
- 隐私：`api/`、`uploads/`、`.env` 不提交；证据文件仅管理员可读；AI 审核可配置关闭
- 文档：[docs/DEPLOY.md](docs/DEPLOY.md) · [docs/REPO_SPLIT.md](docs/REPO_SPLIT.md) · [docs/Tech-Spec.md](docs/Tech-Spec.md)

© 2026 [Eason Zhao](https://imnzak.cn) · 暂未声明开源许可证 · USACO 名称与标志归 USACO 官方所有
</details>

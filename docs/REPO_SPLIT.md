# 仓库拆分说明（从多项目大仓库迁出独立仓库）

## 现状

- 当前 git 根目录是 `/Volumes/数据盘/开发`，这是一个包含多个项目的大仓库。
- `USACO Cert` 只是其中一个子目录，且目前**仅 7 个文件被跟踪**（大量源文件
  仍处于未跟踪状态）。
- 在大仓库里提交本项目的 `web/` 等目录，会与其它项目的历史、忽略规则、
  提交记录混在一起，不利于协作与部署。

因此建议把 USACO Cert 拆分为独立仓库，路径：`/Volumes/数据盘/开发/usaco-cert`。

> 本文档只给出命令序列，**不执行任何 `git init` / 移动 / 删除**。请人工核对后
> 逐步执行。切勿 `rm` 原目录，也不要直接移动，先复制。

## 前置：在旧仓库提交一次快照

在拆分前，先把当前状态在旧仓库提交一次，确保原始数据有据可查：

```sh
cd "/Volumes/数据盘/开发"
git add "USACO Cert"
git commit -m "chore: USACO Cert 拆分前快照"
```

（注意：`api/`、`uploads/`、`node_modules/`、`dist/` 已被 `.gitignore` 排除，
不会进入提交，这是预期行为。）

## 新建独立仓库的精确命令序列

```sh
# 1) 创建目标目录
mkdir -p /Volumes/数据盘/开发/usaco-cert
cd /Volumes/数据盘/开发/usaco-cert

# 2) 初始化仓库
git init

# 3) 复制源码与配置（不移动、不删除原目录）
SRC="/Volumes/数据盘/开发/USACO Cert"
cp -R "$SRC/web"                .
cp -R "$SRC/scripts"            .
cp -R "$SRC/docs"               .
cp    "$SRC/server.js"          .
cp    "$SRC/vite.config.mjs"    .
cp    "$SRC/package.json"       .
cp    "$SRC/package-lock.json"  .
cp    "$SRC/.gitignore"         .
cp    "$SRC/.env.example"       .
cp    "$SRC/AGENTS.md"          .
cp    "$SRC/MEMORY.md"          .
cp    "$SRC/Tech-Spec.md"       .
cp    "$SRC/README.md"          .

# 4) 安装依赖并验证构建
npm ci
npm run build

# 5) 首次提交
git add .
git commit -m "chore: 初始化 USACO Cert 独立仓库"

# 6)（可选）关联远端并推送
# git remote add origin git@github.com:<your-org>/usaco-cert.git
# git branch -M main
# git push -u origin main
```

## 注意事项

- **不要删除原目录** `/Volumes/数据盘/开发/USACO Cert`，确认新仓库可正常构建、
  验证无误后再人工决定如何处理旧目录。
- `api/certs.json` 与 `uploads/` 属于本地运行数据，**不复制进新仓库**；生产环境
  的数据由备份脚本单独管理。
- 新仓库初始化后请再次确认 `git check-ignore -v web/public/assets/usaco-mark.png`
  **不再命中**，确保静态图片可被提交。
- 若原目录中有未跟踪但需要保留的其它文件（如 `.trae/`、`vendor/`），请逐项评估
  是否需要迁入，避免遗漏或带入无关文件。

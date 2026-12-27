# 生产部署手册（USACO Cert）

本文件描述 `https://cert.imnzak.cn` 的生产环境信息、部署、回滚、环境变量、
备份恢复与上线检查清单。所有命令均假设以 `ubuntu` 用户通过 SSH 登录，
需要提权的操作使用 `sudo`。

## 1. 生产环境信息

| 项目 | 值 |
| --- | --- |
| 站点地址 | https://cert.imnzak.cn |
| 应用目录 | `/opt/usaco-cert` |
| 服务名（systemd） | `usaco-cert` |
| 监听端口 | `3002` |
| 反向代理 | nginx，站点配置 `cert.imnzak.cn.conf` |
| TLS 证书 | Let's Encrypt（certbot 自动续期） |
| 主机登录 | `ubuntu`（通过 `sudo` 提权） |

> 注意：早期文档中的 `root` 登录方式已过时，请一律使用 `ubuntu` + `sudo`。

## 2. 环境变量

服务通过环境变量读取配置（见 `server.js`）。生产值放在
`/opt/usaco-cert/.env` 或 systemd 的 `Environment=` / `EnvironmentFile=` 中，
**不要提交到仓库**。可参考仓库根目录的 `.env.example`。

| 变量 | 说明 | 示例 |
| --- | --- | --- |
| `PORT` | HTTP 监听端口 | `3002` |
| `USACO_BASE_DIR` | 数据根目录（`api/`、`uploads/`、`dist/` 所在） | `/opt/usaco-cert` |
| `USACO_ADMIN_USER` | 管理员登录用户名 | `admin` |
| `USACO_ADMIN_PASSWORD` | 管理员登录密码（强随机） | `********` |
| `OPENAI_API_KEY` | AI 审核用 API Key（可留空，后台可另配） | `sk-...` |
| `OPENAI_BASE_URL` | AI 审核 API 基址 | `https://api.openai.com/v1` |
| `AI_REVIEW_MODEL` | AI 审核模型名 | `gpt-4o-mini` |

## 3. 部署步骤

```sh
# 1) 进入应用目录并更新代码
cd /opt/usaco-cert
sudo -u ubuntu git pull --ff-only

# 2) 安装依赖（严格按 lock 文件）
npm ci

# 3) 构建前端到 dist/
npm run build

# 4) 重启服务
sudo systemctl restart usaco-cert

# 5) 确认运行状态
sudo systemctl status usaco-cert --no-pager
```

部署后快速自检：

```sh
curl -sS -o /dev/null -w '%{http_code}\n' https://cert.imnzak.cn/
curl -sS -o /dev/null -w '%{http_code}\n' https://cert.imnzak.cn/api/certs.json   # 期望 404
```

## 4. 回滚

代码回滚：

```sh
cd /opt/usaco-cert
git log --oneline -5                 # 找到上一个稳定提交
git checkout <stable-commit>         # 或 git reset --hard <stable-commit>
npm ci
npm run build
sudo systemctl restart usaco-cert
sudo systemctl status usaco-cert --no-pager
```

数据回滚：见第 5 节，从备份归档中恢复 `api/certs.json` 与 `uploads/`。

## 5. 备份与恢复演练

备份脚本：`scripts/backup.sh`（POSIX sh）。默认输出到
`/var/backups/usaco-cert`，文件名带 UTC 时间戳，保留最近 14 份。

```sh
# 手动执行一次备份
BACKUP_DIR=/var/backups/usaco-cert ./scripts/backup.sh
```

建议通过 cron 每日执行（示例，02:30）：

```cron
30 2 * * * cd /opt/usaco-cert && BACKUP_DIR=/var/backups/usaco-cert ./scripts/backup.sh >> /var/log/usaco-cert-backup.log 2>&1
```

恢复演练（务必在演练目录或维护窗口内进行）：

```sh
# 1) 停服务，避免写入
sudo systemctl stop usaco-cert

# 2) 备份当前数据（保险）
sudo cp api/certs.json api/certs.json.before-restore

# 3) 解包最近一份备份到应用目录
LATEST=$(ls -1t /var/backups/usaco-cert/usaco-cert-*.tar.gz | head -n 1)
sudo tar -xzf "$LATEST" -C /opt/usaco-cert

# 4) 校验数据可解析
node -e "JSON.parse(require('fs').readFileSync('/opt/usaco-cert/api/certs.json','utf8')); console.log('certs.json OK')"

# 5) 重启并抽查
sudo systemctl start usaco-cert
sudo systemctl status usaco-cert --no-pager
```

建议每季度至少做一次完整恢复演练，并记录演练时间与结果。

## 6. 上线前检查清单

- [ ] `npm run build` 成功，`dist/` 已更新。
- [ ] `.env` 中管理员账号密码为强随机值，未提交进仓库。
- [ ] `/api/certs.json` 与 `/server.js` 通过 HTTP 返回 404。
- [ ] 未登录访问 `/api/applications`、`/uploads/*` 返回 401。
- [ ] 注册、登录、申请、自动审核、验证、下载流程可用。
- [ ] 证书页脚与免责声明文案一致（非官方、仅纪念）。
- [ ] nginx 配置为 `cert.imnzak.cn.conf`，Let's Encrypt 证书有效。
- [ ] 最近一次备份成功且可解包。

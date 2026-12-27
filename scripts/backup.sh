#!/bin/sh
# USACO Cert 数据备份脚本
#
# 打包 api/certs.json 与 uploads/ 到 BACKUP_DIR，文件名带 UTC 时间戳，
# 并仅保留最近 14 份备份。
#
# 用法:
#   ./scripts/backup.sh
#   BACKUP_DIR=/path/to/backups ./scripts/backup.sh
#
# 退出码: 0 成功; 非 0 表示失败（set -eu 下任一命令出错即退出）。

set -eu

# 项目根目录：脚本所在目录的上一级
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BASE_DIR=${USACO_BASE_DIR:-$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)}

DB_FILE="$BASE_DIR/api/certs.json"
UPLOAD_DIR="$BASE_DIR/uploads"
BACKUP_DIR=${BACKUP_DIR:-/var/backups/usaco-cert}
RETENTION=14

# 检查数据源
if [ ! -f "$DB_FILE" ]; then
  echo "错误: 未找到数据库文件 $DB_FILE" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

STAMP=$(date -u +%Y%m%dT%H%M%SZ)
ARCHIVE="$BACKUP_DIR/usaco-cert-$STAMP.tar.gz"

# 打包：始终包含 certs.json；uploads/ 不存在时也照常备份（仅含数据库）
if [ -d "$UPLOAD_DIR" ]; then
  tar -czf "$ARCHIVE" -C "$BASE_DIR" api/certs.json uploads
else
  echo "提示: 未找到 uploads/，仅备份 api/certs.json" >&2
  tar -czf "$ARCHIVE" -C "$BASE_DIR" api/certs.json
fi

echo "备份完成: $ARCHIVE"

# 只保留最近 $RETENTION 份（按修改时间排序，最旧的先删）
ls -1t "$BACKUP_DIR"/usaco-cert-*.tar.gz 2>/dev/null \
  | tail -n +"$((RETENTION + 1))" \
  | while IFS= read -r old; do
      rm -f -- "$old"
      echo "已清理旧备份: $old"
    done

exit 0

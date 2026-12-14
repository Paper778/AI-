#!/bin/sh
# 把 scripts/pre-commit 安装为 .git/hooks/pre-commit（本仓库为 Windows，用 Git Bash 运行）
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cp "$ROOT/scripts/pre-commit" "$ROOT/.git/hooks/pre-commit"
chmod +x "$ROOT/.git/hooks/pre-commit"
echo "已安装提交前钩子：.git/hooks/pre-commit"

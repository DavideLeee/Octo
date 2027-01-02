#!/usr/bin/env bash
# 双击或运行即可打开 Octo 数据看板（无需记命令）
cd "$(dirname "$0")/.." || exit 1
exec node scripts/dashboard.mjs "$@"

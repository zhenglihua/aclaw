#!/bin/bash
# GitHub Push Script
# Usage: ./push-to-github.sh

cd "$(dirname "$0")"

echo "正在推送到 GitHub..."

# 设置远程（如果还没有）
git remote -v | grep -q origin || git remote add origin https://github.com/zhenglihua/aclaw.git

# 推送到 GitHub
git push -u origin desktop

echo "推送完成!"

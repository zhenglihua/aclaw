from fpdf import FPDF
import sys

# 简单的 PDF 生成
pdf = FPDF()
pdf.add_page()
pdf.set_font("Arial", size=16)

# 标题
pdf.set_font("Arial", "B", size=20)
pdf.cell(200, 15, "AClaw 产品规划 PRD 文档", ln=True, align="C")

pdf.ln(10)

# 内容
pdf.set_font("Arial", size=12)

content = """
1. 产品概述

1.1 产品定义
AClaw（龙虾桌面助手）是一款面向技术爱好者和开发者的本地 AI 助手管理工具，提供 OpenClaw 的桌面客户端集成，支持开机自启动，沙盒运行等特性。

1.2 目标用户
- 技术爱好者
- 独立开发者
- 需要本地 AI 助手能力的用户

1.3 核心价值主张
- 便携性：无需安装 Node.js，开箱即用
- 自启动：开机即运行的桌面助手
- 本地化：数据留在本地，保护隐私


2. 功能规划

2.1 核心功能（已实现）
- Gateway 启动/停止 - 已完成
- 守护进程 - 已完成
- 开机自启动 - 已完成
- 沙盒运行 - 已完成
- 版本显示 - 已完成

2.2 规划中的功能
- 系统托盘图标 - P1
- 快速命令面板 - P2
- 插件管理 - P2
- 日志查看器 - P2


3. 技术架构

3.1 技术栈
- 前端：React + TypeScript
- 桌面框架：Tauri 2.x
- 后端逻辑：Rust

3.2 目录结构
AClaw/
- aclaw.exe 主程序
- node/ Node.js 便携版
- openclaw/ OpenClaw 便携版
- config/ 配置文件
- data/ 数据目录
- logs/ 日志目录
"""

for line in content.split('\n'):
    pdf.multi_cell(0, 8, line)

pdf.output(r'C:\Users\16459\.openclaw\workspace\aclaw-projects\aclaw-desktop\docs\PRD.pdf')
print("PDF 生成成功!")

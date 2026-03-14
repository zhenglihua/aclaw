# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**AClaw 龙虾管家** - OpenClaw 桌面运维工具，基于 Tauri 2.x 构建的 Windows 桌面应用程序。

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Backend**: Rust (Tauri 2.x)
- **Platform**: Windows desktop (WebView2)

## Build Commands

```bash
# 开发模式
npm run dev                 # 启动前端开发服务器 (端口 1420)
npm run tauri dev          # 启动 Tauri 开发模式（前端 + Rust 后端）

# 构建
npm run build              # 构建前端 (TypeScript + Vite)
npm run tauri build        # 构建生产版本 (生成 .exe)

# Tauri CLI
npm run tauri <command>    # 运行 Tauri 命令
```

## Architecture

```
aclaw-desktop/
├── src/                   # React 前端源码
│   ├── main.tsx          # 前端入口
│   ├── App.tsx           # 主应用组件 (含完整 UI)
│   └── index.css         # 全局样式
├── src-tauri/            # Rust 后端源码
│   ├── src/lib.rs        # 后端主逻辑 (Tauri 命令、托盘、守护进程)
│   ├── Cargo.toml        # Rust 依赖配置
│   └── tauri.conf.json  # Tauri 应用配置
├── index.html            # HTML 入口
├── vite.config.ts        # Vite 配置
└── package.json          # Node 依赖配置
```

### Frontend (`src/App.tsx`)

- 单文件组件，包含完整 UI（首页、安装、状态、配置、故障排查、升级）
- 通过 `@tauri-apps/api/core` 的 `invoke` 调用 Rust 后端命令
- 通过 `@tauri-apps/api/event` 监听后端事件

### Backend (`src-tauri/src/lib.rs`)

核心功能模块：

1. **守护进程** (`guard_monitor_task`)
   - 定期检查 Gateway 运行状态
   - Gateway 停止时自动重启
   - 支持 bypass 模式（手动停止时跳过守护）

2. **托盘系统**
   - 左键点击显示窗口
   - 右键菜单：显示/启动/停止/守护/自启动/退出
   - 使用 `tauri::tray` API

3. **Tauri 命令** (与前端交互)
   - `start_gateway_command` / `stop_gateway_command`
   - `check_gateway_status` / `get_guard_status`
   - `set_guard_enabled` / `set_autostart_enabled`
   - `install_nodejs_local` / `install_openclaw`

4. **系统集成**
   - 开机自启动 (Windows Task Scheduler)
   - 进程管理 (netstat + taskkill)
   - 日志系统 (写入 `Desktop/AClaw/logs/aclaw.log`)

## Key Features

- **Gateway 守护**: 自动检测并重启 Gateway 进程
- **托盘运行**: 关闭窗口最小化到系统托盘
- **开机自启**: 使用 Windows 任务计划程序
- **快捷面板**: `Ctrl+Shift+L` 打开快捷命令面板
- **静默启动**: Gateway 后台运行，无黑窗口

## Configuration & Data

- **配置目录**: `Desktop/AClaw/config/guard.json`
- **日志文件**: `Desktop/AClaw/logs/aclaw.log`
- **便携模式**: 自动检测 `node/` 和 `openclaw/` 目录是否存在

## Development Notes

1. 前端热更新：修改 `src/` 后自动刷新
2. Rust 调试：`src-tauri/target/debug/aclaw-desktop.exe`
3. 生产构建：`src-tauri/target/release/aclaw-desktop.exe`
4. Tauri v2 使用 `capabilities/` 目录管理权限

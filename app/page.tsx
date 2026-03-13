'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

interface GuardStatus {
  enabled: boolean;
  is_running: boolean;
  last_check: string | null;
}

export default function Home() {
  const [guardStatus, setGuardStatus] = useState<GuardStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  // 加载守护状态
  const loadGuardStatus = async () => {
    try {
      const status = await invoke<GuardStatus>('get_guard_status');
      setGuardStatus(status);
    } catch (error) {
      console.error('获取守护状态失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 切换守护开关
  const toggleGuard = async () => {
    if (!guardStatus || toggling) return;
    setToggling(true);
    try {
      await invoke('set_guard_enabled', { enabled: !guardStatus.enabled });
      await loadGuardStatus();
    } catch (error) {
      console.error('切换守护失败:', error);
    } finally {
      setToggling(false);
    }
  };

  // 手动启动 Gateway
  const handleStartGateway = async () => {
    try {
      await invoke('start_gateway_command');
      // 等待一下再检查状态
      setTimeout(async () => {
        await invoke('check_gateway_status');
        await loadGuardStatus();
      }, 2000);
    } catch (error) {
      console.error('启动 Gateway 失败:', error);
    }
  };

  useEffect(() => {
    loadGuardStatus();

    // 监听守护状态变化事件
    const unlisten = listen<GuardStatus>('guard-status-changed', (event) => {
      setGuardStatus(event.payload);
    });

    return () => {
      unlisten.then(fn => fn());
    };
  }, []);

  // 获取状态显示文本
  const getStatusText = () => {
    if (!guardStatus) return '加载中...';
    if (guardStatus.enabled && guardStatus.is_running) return '运行中';
    if (guardStatus.enabled && !guardStatus.is_running) return '守护中 (Gateway 未运行)';
    return '已停止';
  };

  // 获取状态颜色
  const getStatusColor = () => {
    if (!guardStatus) return '#94a3b8';
    if (guardStatus.enabled && guardStatus.is_running) return '#22c55e';
    if (guardStatus.enabled && !guardStatus.is_running) return '#f97316';
    return '#94a3b8';
  };

  return (
    <>
      <nav className="navbar">
        <div className="navbar-content">
          <Link href="/" className="logo">
            🦐 AClaw
          </Link>
          <div className="nav-links">
            <Link href="/download">下载</Link>
            <Link href="/docs">文档</Link>
            <Link href="/blog">博客</Link>
            <a href="https://github.com/openclaw" target="_blank">GitHub</a>
          </div>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-content">
          <div className="logo-large">🦐</div>
          <h1>
            你的专属<br />
            <span>AI 龙虾助手</span>
          </h1>
          <p>
            AClaw 龙虾管家 — 让你桌面上的 AI 助手全天候为你工作。<br />
            一键安装 · 智能运维 · 轻松上手
          </p>
          
          <div className="cta-buttons">
            <Link href="/download" className="btn btn-primary">
              立即下载
            </Link>
            <Link href="/docs" className="btn btn-secondary">
              快速开始
            </Link>
          </div>
        </div>
      </section>

      {/* 守护进程状态面板 */}
      <section className="guard-section">
        <div className="guard-panel">
          <div className="guard-header">
            <div className="guard-title">
              <span className="guard-icon">🛡️</span>
              <h2>OpenClaw 守护进程</h2>
            </div>
            <div className="guard-status" style={{ color: getStatusColor() }}>
              <span className="status-dot" style={{ backgroundColor: getStatusColor() }}></span>
              {getStatusText()}
            </div>
          </div>
          
          <div className="guard-content">
            <p className="guard-desc">
              守护进程可以自动监控 Gateway 状态，当进程异常退出时自动重启，确保你的 AI 助手 7×24 小时在线。
            </p>
            
            <div className="guard-controls">
              <div className="guard-toggle">
                <span className="toggle-label">自动守护</span>
                <button 
                  className={`toggle-switch ${guardStatus?.enabled ? 'active' : ''}`}
                  onClick={toggleGuard}
                  disabled={toggling || loading}
                >
                  <span className="toggle-knob"></span>
                </button>
              </div>
              
              {!guardStatus?.is_running && (
                <button 
                  className="btn btn-primary btn-small"
                  onClick={handleStartGateway}
                >
                  启动 Gateway
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="features">
        <h2>为什么选择 AClaw？</h2>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">⚡</div>
            <h3>A for Auto</h3>
            <p>一键安装，自动运维。告别繁琐配置，新手也能快速上手。</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🤖</div>
            <h3>A for AI</h3>
            <p>专为 OpenClaw AI Agent 打造，让人工智能为你服务。</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🎯</div>
            <h3>A for Accessible</h3>
            <p>复杂技术降维处理，让每个人都能轻松使用。</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🦐</div>
            <h3>A for One</h3>
            <p>领养一只专属的 AI 小龙虾，7×24 小时为你待命。</p>
          </div>
        </div>
      </section>

      <section className="cta-section">
        <h2>准备好迎接你的 AI 助手了吗？</h2>
        <Link href="/download" className="btn btn-primary">
          立即下载 AClaw
        </Link>
      </section>

      <footer className="footer">
        <p>
          © 2026 AClaw. 用 🦐 驱动 · 基于 <a href="https://github.com/openclaw">OpenClaw</a>
        </p>
      </footer>

      <style jsx>{`
        .guard-section {
          padding: 40px 24px;
          max-width: 800px;
          margin: 0 auto;
        }
        
        .guard-panel {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 24px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
        }
        
        .guard-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
          flex-wrap: wrap;
          gap: 12px;
        }
        
        .guard-title {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .guard-icon {
          font-size: 28px;
        }
        
        .guard-title h2 {
          font-size: 20px;
          font-weight: 600;
          color: var(--primary);
          margin: 0;
        }
        
        .guard-status {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
          font-weight: 500;
        }
        
        .status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          animation: pulse 2s infinite;
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        
        .guard-content {
          padding-top: 16px;
          border-top: 1px solid #f1f5f9;
        }
        
        .guard-desc {
          color: #64748b;
          font-size: 14px;
          line-height: 1.6;
          margin-bottom: 20px;
        }
        
        .guard-controls {
          display: flex;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
        }
        
        .guard-toggle {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .toggle-label {
          font-size: 14px;
          font-weight: 500;
          color: #374151;
        }
        
        .toggle-switch {
          position: relative;
          width: 48px;
          height: 26px;
          background: #e2e8f0;
          border: none;
          border-radius: 13px;
          cursor: pointer;
          transition: background 0.3s;
          padding: 0;
        }
        
        .toggle-switch.active {
          background: #22c55e;
        }
        
        .toggle-knob {
          position: absolute;
          top: 3px;
          left: 3px;
          width: 20px;
          height: 20px;
          background: white;
          border-radius: 50%;
          transition: transform 0.3s;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        }
        
        .toggle-switch.active .toggle-knob {
          transform: translateX(22px);
        }
        
        .btn-small {
          padding: 8px 16px;
          font-size: 14px;
        }
      `}</style>
    </>
  );
}

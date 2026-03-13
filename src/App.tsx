import { useState, useEffect } from 'react';
import { Command } from '@tauri-apps/plugin-shell';

type Tab = 'home' | 'install' | 'status' | 'config' | 'troubleshoot' | 'upgrade';

interface OpenClawStatus {
  installed: boolean;
  running: boolean;
  version: string;
  gatewayPort: number;
}

async function checkOpenClawStatus(): Promise<OpenClawStatus> {
  const status: OpenClawStatus = {
    installed: false,
    running: false,
    version: '未知',
    gatewayPort: 18789,
  };

  try {
    // Check if openclaw is installed
    const versionCmd = Command.create('openclaw-version');
    const versionOutput = await versionCmd.execute();
    if (versionOutput.code === 0) {
      status.installed = true;
      // Parse version from output like "OpenClaw 2026.3.11"
      const match = versionOutput.stdout.match(/OpenClaw\s+(\d+\.\d+\.\d+)/);
      if (match) {
        status.version = match[1];
      }
    }
  } catch (e) {
    console.log('OpenClaw not installed:', e);
  }

  try {
    // Check if Gateway is running (port 18789)
    const statusCmd = Command.create('openclaw-status');
    const statusOutput = await statusCmd.execute();
    if (statusOutput.stdout.includes('LISTENING')) {
      status.running = true;
    }
  } catch (e) {
    console.log('Gateway not running:', e);
  }

  return status;
}

async function startOpenClaw() {
  try {
    const cmd = Command.create('openclaw-start');
    await cmd.execute();
    return true;
  } catch (e) {
    console.error('Failed to start:', e);
    return false;
  }
}

async function stopOpenClaw() {
  try {
    const cmd = Command.create('openclaw-stop');
    await cmd.execute();
    return true;
  } catch (e) {
    console.error('Failed to stop:', e);
    return false;
  }
}

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [status, setStatus] = useState<OpenClawStatus>({
    installed: false,
    running: false,
    version: '检测中...',
    gatewayPort: 18789,
  });
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Check status on mount
  useEffect(() => {
    checkStatus();
  }, []);

  const checkStatus = async () => {
    setLoading(true);
    try {
      const s = await checkOpenClawStatus();
      setStatus(s);
    } catch (e) {
      console.error('Failed to check status:', e);
    }
    setLoading(false);
  };

  const handleStart = async () => {
    setActionLoading(true);
    const success = await startOpenClaw();
    if (success) {
      await checkStatus();
    }
    setActionLoading(false);
  };

  const handleStop = async () => {
    setActionLoading(true);
    const success = await stopOpenClaw();
    if (success) {
      await checkStatus();
    }
    setActionLoading(false);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <div className="home">
            <div className="logo">🦐</div>
            <h1>AClaw 龙虾管家</h1>
            <p className="subtitle">OpenClaw 桌面运维工具</p>
            
            <div className="status-card">
              <div className="status-item">
                <span className="label">安装状态</span>
                <span className={`value ${status.installed ? 'success' : 'warning'}`}>
                  {loading ? '检测中...' : status.installed ? '已安装' : '未安装'}
                </span>
              </div>
              <div className="status-item">
                <span className="label">运行状态</span>
                <span className={`value ${status.running ? 'success' : 'error'}`}>
                  {loading ? '检测中...' : status.running ? '运行中' : '未运行'}
                </span>
              </div>
              <div className="status-item">
                <span className="label">版本</span>
                <span className="value">{status.version}</span>
              </div>
            </div>

            <div className="quick-actions">
              {!status.installed ? (
                <button className="btn-primary" onClick={() => setActiveTab('install')}>
                  一键安装
                </button>
              ) : !status.running ? (
                <button 
                  className="btn-primary" 
                  onClick={handleStart}
                  disabled={actionLoading}
                >
                  {actionLoading ? '启动中...' : '启动服务'}
                </button>
              ) : (
                <button 
                  className="btn-secondary"
                  onClick={handleStop}
                  disabled={actionLoading}
                >
                  {actionLoading ? '停止中...' : '停止服务'}
                </button>
              )}
              <button className="btn-secondary" onClick={() => setActiveTab('status')}>
                查看状态
              </button>
              <button className="btn-secondary" onClick={checkStatus} disabled={loading}>
                {loading ? '刷新中...' : '刷新状态'}
              </button>
            </div>
          </div>
        );

      case 'install':
        return (
          <div className="install">
            <h2>⚡ 一键安装</h2>
            <p>自动检测环境，帮你完成 OpenClaw 的安装配置</p>
            
            <div className="install-steps">
              <div className="step">
                <div className="step-num">1</div>
                <div className="step-content">
                  <h3>检测环境</h3>
                  <p>检查 Node.js 版本和依赖</p>
                </div>
              </div>
              <div className="step">
                <div className="step-num">2</div>
                <div className="step-content">
                  <h3>安装 OpenClaw</h3>
                  <p>通过 npm 全局安装</p>
                </div>
              </div>
              <div className="step">
                <div className="step-num">3</div>
                <div className="step-content">
                  <h3>配置服务</h3>
                  <p>设置默认参数和通道</p>
                </div>
              </div>
            </div>

            <button className="btn-primary install-btn">
              开始安装
            </button>
          </div>
        );

      case 'status':
        return (
          <div className="status">
            <h2>📊 状态监控</h2>
            
            <div className="status-grid">
              <div className="status-card-large">
                <div className="card-icon">🟢</div>
                <h3>Gateway 状态</h3>
                <p className={status.running ? 'text-success' : 'text-error'}>
                  {status.running ? '运行中' : '已停止'}
                </p>
              </div>
              
              <div className="status-card-large">
                <div className="card-icon">📡</div>
                <h3>端口</h3>
                <p>{status.gatewayPort}</p>
              </div>
              
              <div className="status-card-large">
                <div className="card-icon">🧩</div>
                <h3>版本</h3>
                <p>{status.version}</p>
              </div>
              
              <div className="status-card-large">
                <div className="card-icon">💬</div>
                <h3>安装状态</h3>
                <p>{status.installed ? '已安装' : '未安装'}</p>
              </div>
            </div>

            <button className="btn-secondary" onClick={checkStatus} disabled={loading}>
              {loading ? '刷新中...' : '刷新状态'}
            </button>
          </div>
        );

      case 'config':
        return (
          <div className="config">
            <h2>⚙️ 配置管理</h2>
            
            <div className="config-section">
              <h3>基础配置</h3>
              <div className="config-item">
                <label>Gateway 端口</label>
                <input type="number" defaultValue={status.gatewayPort} />
              </div>
              <div className="config-item">
                <label>默认模型</label>
                <select>
                  <option>Claude Sonnet</option>
                  <option>Claude Haiku</option>
                </select>
              </div>
            </div>

            <div className="config-section">
              <h3>通道配置</h3>
              <div className="channel-toggle">
                <span>Telegram</span>
                <input type="checkbox" />
              </div>
              <div className="channel-toggle">
                <span>Discord</span>
                <input type="checkbox" />
              </div>
              <div className="channel-toggle">
                <span>QQ</span>
                <input type="checkbox" />
              </div>
            </div>

            <button className="btn-primary">保存配置</button>
          </div>
        );

      case 'troubleshoot':
        return (
          <div className="troubleshoot">
            <h2>🔧 故障排查</h2>
            
            <div className="troubleshoot-tools">
              <button className="tool-btn">
                <span className="tool-icon">🔍</span>
                <span>自动诊断</span>
              </button>
              <button className="tool-btn">
                <span className="tool-icon">📋</span>
                <span>查看日志</span>
              </button>
              <button className="tool-btn">
                <span className="tool-icon">🔄</span>
                <span>重启服务</span>
              </button>
              <button className="tool-btn">
                <span className="tool-icon">🧹</span>
                <span>清理缓存</span>
              </button>
            </div>

            <div className="common-issues">
              <h3>常见问题</h3>
              <details>
                <summary>无法连接 Gateway</summary>
                <p>请检查 OpenClaw 服务是否启动，端口是否正确</p>
              </details>
              <details>
                <summary>消息发送失败</summary>
                <p>检查通道配置是否正确，API Token 是否有效</p>
              </details>
              <details>
                <summary>AI 不响应</summary>
                <p>检查 API Key 配置，确认模型余额充足</p>
              </details>
            </div>
          </div>
        );

      case 'upgrade':
        return (
          <div className="upgrade">
            <h2>🚀 版本升级</h2>
            
            <div className="upgrade-info">
              <div className="version-row">
                <span>当前版本</span>
                <span className="version">{status.version}</span>
              </div>
              <div className="version-row">
                <span>最新版本</span>
                <span className="version latest">检查中...</span>
              </div>
            </div>

            <button className="btn-primary">
              检查更新
            </button>

            <div className="upgrade-notes">
              <h3>更新日志</h3>
              <p>暂无更新</p>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-header">
          <span className="logo-icon">🦐</span>
          <span className="logo-text">AClaw</span>
        </div>
        
        <nav className="nav">
          <button 
            className={`nav-item ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            🏠 首页
          </button>
          <button 
            className={`nav-item ${activeTab === 'install' ? 'active' : ''}`}
            onClick={() => setActiveTab('install')}
          >
            ⚡ 安装
          </button>
          <button 
            className={`nav-item ${activeTab === 'status' ? 'active' : ''}`}
            onClick={() => setActiveTab('status')}
          >
            📊 状态
          </button>
          <button 
            className={`nav-item ${activeTab === 'config' ? 'active' : ''}`}
            onClick={() => setActiveTab('config')}
          >
            ⚙️ 配置
          </button>
          <button 
            className={`nav-item ${activeTab === 'troubleshoot' ? 'active' : ''}`}
            onClick={() => setActiveTab('troubleshoot')}
          >
            🔧 故障
          </button>
          <button 
            className={`nav-item ${activeTab === 'upgrade' ? 'active' : ''}`}
            onClick={() => setActiveTab('upgrade')}
          >
            🚀 升级
          </button>
        </nav>

        <div className="sidebar-footer">
          <span className="version-small">v1.0.0</span>
        </div>
      </aside>

      <main className="main-content">
        {renderContent()}
      </main>
    </div>
  );
}

export default App;

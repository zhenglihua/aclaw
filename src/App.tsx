import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

type Tab = 'home' | 'install' | 'status' | 'config' | 'troubleshoot' | 'upgrade';

interface OpenClawStatus {
  installed: boolean;
  running: boolean;
  version: string;
  gatewayPort: number;
}

interface GuardStatus {
  enabled: boolean;
  active: boolean;
  lastCheck: string;
  autoRestartCount: number;
}

// Check if Gateway is running via backend
async function checkGatewayRunning(): Promise<boolean> {
  try {
    const result = await invoke<boolean>('check_gateway_status');
    return result;
  } catch (e) {
    console.error('Failed to check gateway status:', e);
    // Fallback to WebSocket check
    try {
      const ws = new WebSocket('ws://localhost:18789');
      return new Promise((resolve) => {
        ws.onopen = () => {
          ws.close();
          resolve(true);
        };
        ws.onerror = () => resolve(false);
        setTimeout(() => resolve(false), 2000);
      });
    } catch {
      return false;
    }
  }
}

// Check OpenClaw status (包含版本号，用于初始加载)
async function checkOpenClawStatus(): Promise<OpenClawStatus> {
  const status: OpenClawStatus = {
    installed: false,
    running: false,
    version: '未知',
    gatewayPort: 18789,
  };

  try {
    // 获取真实版本号（仅在初始时获取）
    try {
      const version = await invoke<string>('get_openclaw_version');
      status.version = version;
    } catch (e) {
      console.error('Failed to get version:', e);
    }

    const isRunning = await checkGatewayRunning();
    if (isRunning) {
      status.running = true;
      status.installed = true;
    }
  } catch (e) {
    console.error('Status check error:', e);
  }

  return status;
}

// 仅检查 Gateway 运行状态（不获取版本号，用于定期检查，避免启动进程）
async function checkGatewayStatusOnly(): Promise<boolean> {
  try {
    const result = await invoke<boolean>('check_gateway_status');
    return result;
  } catch (e) {
    console.error('Failed to check gateway status:', e);
    // Fallback to WebSocket check
    try {
      const ws = new WebSocket('ws://localhost:18789');
      return new Promise((resolve) => {
        ws.onopen = () => {
          ws.close();
          resolve(true);
        };
        ws.onerror = () => resolve(false);
        setTimeout(() => resolve(false), 2000);
      });
    } catch {
      return false;
    }
  }
}

// Load guard config from localStorage
function loadGuardConfig(): GuardStatus {
  try {
    const saved = localStorage.getItem('aclaw_guard');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Failed to load guard config:', e);
  }
  return {
    enabled: false,
    active: false,
    lastCheck: '',
    autoRestartCount: 0,
  };
}

// Save guard config to localStorage
function saveGuardConfig(config: GuardStatus): void {
  try {
    localStorage.setItem('aclaw_guard', JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save guard config:', e);
  }
}

// Enable/disable guard via backend
async function setGuardEnabled(enabled: boolean): Promise<boolean> {
  try {
    await invoke('set_guard_enabled', { enabled });
    return true;
  } catch (e) {
    console.error('Failed to set guard enabled:', e);
    return false;
  }
}

// Get autostart status
async function getAutoStartEnabled(): Promise<boolean> {
  try {
    return await invoke<boolean>('get_autostart_enabled');
  } catch (e) {
    console.error('Failed to get autostart status:', e);
    return false;
  }
}

// Set autostart enabled/disabled
async function setAutoStartEnabled(enabled: boolean): Promise<boolean> {
  try {
    await invoke('set_autostart_enabled', { enabled });
    return true;
  } catch (e) {
    console.error('Failed to set autostart:', e);
    return false;
  }
}

// Listen for guard status changes from backend
async function setupGuardListener(onStatusChange: (status: { is_running: boolean; last_check?: string }) => void) {
  try {
    await listen<{ is_running: boolean; last_check?: string }>('guard-status-changed', (event) => {
      onStatusChange(event.payload);
    });
  } catch (e) {
    console.error('Failed to setup guard listener:', e);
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
  const [guard, setGuard] = useState<GuardStatus>(loadGuardConfig);
  const [autoStart, setAutoStart] = useState(false);
  const [showCommandPanel, setShowCommandPanel] = useState(false);
  const guardTimerRef = useRef<number | null>(null);

  // Check status on mount
  useEffect(() => {
    checkStatus();
    checkAutoStart();
    
    // Setup keyboard shortcut Ctrl+Shift+L to show command panel
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'L') {
        e.preventDefault();
        setShowCommandPanel(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    
    // Listen for notifications from backend
    listen('show-notification', (event: any) => {
      const { title, body } = event.payload;
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    });
    
    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    
    // Setup listener for backend guard events
    setupGuardListener((backendStatus) => {
      setStatus(prev => ({
        ...prev,
        running: backendStatus.is_running,
        installed: backendStatus.is_running,
      }));
    });
  }, []);

  // Guard monitoring via backend
  useEffect(() => {
    if (guard.enabled) {
      // Start guard monitoring - backend handles the actual monitoring
      // Frontend just needs to sync status periodically
      // 使用 checkGatewayStatusOnly() 只检查状态，不获取版本号（避免启动进程）
      guardTimerRef.current = window.setInterval(async () => {
        const isRunning = await checkGatewayStatusOnly();
        setStatus(prev => ({
          ...prev,
          running: isRunning,
          installed: isRunning,
        }));
        setGuard(prev => ({
          ...prev,
          lastCheck: new Date().toLocaleString(),
        }));
      }, 10000); // Check every 10 seconds
    }

    return () => {
      if (guardTimerRef.current) {
        clearInterval(guardTimerRef.current);
        guardTimerRef.current = null;
      }
    };
  }, [guard.enabled]);

  const checkStatus = async () => {
    setLoading(true);
    try {
      const s = await checkOpenClawStatus();
      setStatus(s);
      setGuard(prev => ({
        ...prev,
        lastCheck: new Date().toLocaleString(),
      }));
    } catch (e) {
      console.error('Failed to check status:', e);
    }
    setLoading(false);
  };

  // Check autostart status
  const checkAutoStart = async () => {
    try {
      const enabled = await getAutoStartEnabled();
      setAutoStart(enabled);
    } catch (e) {
      console.error('Failed to check autostart:', e);
    }
  };

  // Toggle autostart
  const toggleAutoStart = async () => {
    const newEnabled = !autoStart;
    const success = await setAutoStartEnabled(newEnabled);
    if (success) {
      setAutoStart(newEnabled);
    }
  };

  const toggleGuard = async () => {
    const newEnabled = !guard.enabled;
    const success = await setGuardEnabled(newEnabled);
    
    if (success) {
      const newGuard = {
        ...guard,
        enabled: newEnabled,
        active: newEnabled ? true : false,
      };
      setGuard(newGuard);
      saveGuardConfig(newGuard);
    }
  };

  // 切换 Gateway 启动/停止
  const toggleGateway = async () => {
    if (status.running) {
      await invoke('stop_gateway_command');
    } else {
      await invoke('start_gateway_command');
    }
    await checkStatus();
  };

  // 启动 Gateway
  const handleStart = async () => {
    setLoading(true);
    try {
      await invoke('start_gateway_command');
      // 发送通知
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('AClaw', { body: '🚀 Gateway 已启动' });
      }
      // 等待几秒后刷新状态
      setTimeout(() => checkStatus(), 3000);
    } catch (e) {
      console.error('Failed to start:', e);
    }
    setLoading(false);
  };

  // 停止 Gateway
  const handleStop = async () => {
    setLoading(true);
    try {
      await invoke('stop_gateway_command');
      // 发送通知
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('AClaw', { body: '⏹️ Gateway 已停止' });
      }
      // 等待几秒后刷新状态
      setTimeout(() => checkStatus(), 3000);
    } catch (e) {
      console.error('Failed to stop:', e);
    }
    setLoading(false);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <div className="home">
            <div className="logo">🦐</div>
            <h1>AClaw 龙虾管家</h1>
            <p className="subtitle">OpenClaw 桌面运维工具</p>
            
            {/* 大字状态指示器 */}
            <div className={`big-status ${status.running ? 'running' : 'stopped'}`}>
              <div className="big-status-icon">{status.running ? '✅' : '⏹️'}</div>
              <div className="big-status-text">
                {loading ? '检测中...' : status.running ? '运行正常' : '未运行'}
              </div>
              {status.running && <div className="big-status-version">{status.version}</div>}
            </div>
            
            <div className="status-card">
              <div className="status-item">
                <span className="label">运行状态</span>
                <span className={`value ${status.running ? 'success' : 'error'}`}>
                  {loading ? '检测中...' : status.running ? '运行中' : '未运行'}
                </span>
              </div>
              <div className="status-item">
                <span className="label">🛡️ 守护</span>
                <span className={`value ${guard.enabled ? 'success' : 'warning'}`}>
                  {guard.enabled ? '已开启' : '已关闭'}
                </span>
              </div>
              <div className="status-item">
                <span className="label">🚀 开机自启</span>
                <button 
                  className={`toggle-btn ${autoStart ? 'on' : 'off'}`}
                  onClick={toggleAutoStart}
                >
                  {autoStart ? '已开启' : '已关闭'}
                </button>
              </div>
            </div>

            <div className="quick-actions">
              {!status.running ? (
                <button 
                  className="btn-primary" 
                  onClick={handleStart}
                  disabled={loading}
                >
                  {loading ? '启动中...' : '启动'}
                </button>
              ) : (
                <button 
                  className="btn-warning" 
                  onClick={handleStop}
                  disabled={loading}
                >
                  {loading ? '停止中...' : '停止'}
                </button>
              )}
              <button 
                className={guard.enabled ? "btn-warning" : "btn-primary"} 
                onClick={toggleGuard}
              >
                {guard.enabled ? '关闭守护' : '开启守护'}
              </button>
              <button className="btn-secondary" onClick={checkStatus} disabled={loading}>
                刷新
              </button>
            </div>
          </div>
        );

      case 'install':
        return (
          <div className="install">
            <h2>⚡ 一键安装</h2>
            <p>点击按钮自动完成安装（需要 Node.js 安装包已下载）</p>
            
            <button 
              className="btn-primary install-btn"
              onClick={async () => {
                try {
                  await invoke('install_nodejs_local');
                  await invoke('install_openclaw');
                  await invoke('start_gateway_command');
                  alert('安装完成！');
                  checkStatus();
                } catch (e) {
                  alert('安装失败: ' + e);
                }
              }}
            >
              🚀 一键安装
            </button>
            
            <p style={{marginTop: 20, fontSize: 12, color: '#666'}}>
              安装包位置: 桌面/AClaw/offline/
            </p>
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

              <div className="status-card-large">
                <div className="card-icon">🛡️</div>
                <h3>守护模式</h3>
                <p className={guard.enabled ? 'text-success' : 'text-error'}>
                  {guard.enabled ? '已开启' : '已关闭'}
                </p>
              </div>

              <div className="status-card-large">
                <div className="card-icon">🔄</div>
                <h3>自动重启</h3>
                <p>{guard.autoRestartCount} 次</p>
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
      
      {/* 快捷命令面板 */}
      {showCommandPanel && (
        <div className="command-panel-overlay" onClick={() => setShowCommandPanel(false)}>
          <div className="command-panel" onClick={e => e.stopPropagation()}>
            <div className="command-panel-header">
              <h3>⚡ 快捷命令</h3>
              <button className="close-btn" onClick={() => setShowCommandPanel(false)}>×</button>
            </div>
            <div className="command-list">
              <button className="command-item" onClick={() => { toggleGuard(); setShowCommandPanel(false); }}>
                <span className="cmd-icon">🛡️</span>
                <span className="cmd-text">切换守护状态</span>
                <span className="cmd-key">G</span>
              </button>
              <button className="command-item" onClick={() => { toggleAutoStart(); setShowCommandPanel(false); }}>
                <span className="cmd-icon">🚀</span>
                <span className="cmd-text">切换开机自启</span>
                <span className="cmd-key">A</span>
              </button>
              <button className="command-item" onClick={() => { toggleGateway(); setShowCommandPanel(false); }}>
                <span className="cmd-icon">▶️</span>
                <span className="cmd-text">启动/停止 Gateway</span>
                <span className="cmd-key">S</span>
              </button>
            </div>
            <div className="command-panel-footer">
              按 Ctrl+Shift+L 关闭
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

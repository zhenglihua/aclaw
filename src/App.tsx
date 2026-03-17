import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

type Tab = 'home' | 'status' | 'config';

interface OpenClawStatus {
  installed: boolean;
  running: boolean;
  version: string;
  gatewayPort: number;
  error?: string | null;
}

interface GuardStatus {
  enabled: boolean;
  active: boolean;
  lastCheck: string;
  autoRestartCount: number;
}

// 沙盒/便携模式配置
interface SandboxConfig {
  enabled: boolean;
  node_path: string;
  openclaw_path: string;
  data_dir: string;
}

// 运行模式
type RunMode = 'global' | 'sandbox' | 'sandbox_auto' | 'sandbox_disabled';

// 诊断问题
interface DiagnosticIssue {
  code: string;
  severity: string;
  title: string;
  description: string;
  fix_action: string;
}

// 诊断结果
interface DiagnosticResult {
  overall_status: string;
  issues: DiagnosticIssue[];
}

// 运行诊断
async function runDiagnostics(): Promise<DiagnosticResult> {
  try {
    return await invoke<DiagnosticResult>('run_diagnostics');
  } catch (e) {
    console.error('Failed to run diagnostics:', e);
    return {
      overall_status: 'error',
      issues: [{
        code: 'UNKNOWN',
        severity: 'error',
        title: '诊断失败',
        description: String(e),
        fix_action: 'none',
      }],
    };
  }
}

// 修复问题
async function fixIssue(issueCode: string): Promise<string> {
  try {
    return await invoke<string>('fix_issue', { issueCode });
  } catch (e) {
    console.error('Failed to fix issue:', e);
    return String(e);
  }
}

// 获取沙盒配置
async function getSandboxConfig(): Promise<SandboxConfig> {
  try {
    return await invoke<SandboxConfig>('get_sandbox_config');
  } catch (e) {
    console.error('Failed to get sandbox config:', e);
    return {
      enabled: false,
      node_path: '',
      openclaw_path: '',
      data_dir: '',
    };
  }
}

// 保存沙盒配置到后端
async function saveSandboxConfigToBackend(config: SandboxConfig): Promise<boolean> {
  try {
    await invoke('set_sandbox_config', { sandbox: config });
    return true;
  } catch (e) {
    console.error('Failed to save sandbox config:', e);
    return false;
  }
}

// 获取当前运行模式
async function getRunMode(): Promise<RunMode> {
  try {
    return await invoke<RunMode>('get_run_mode');
  } catch (e) {
    console.error('Failed to get run mode:', e);
    return 'global';
  }
}

// 检测沙盒路径是否有效
async function checkSandboxPaths(config: SandboxConfig): Promise<boolean> {
  try {
    return await invoke<boolean>('check_sandbox_paths', { sandbox: config });
  } catch (e) {
    console.error('Failed to check sandbox paths:', e);
    return false;
  }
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
    error: null,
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
    error: null,
  });
  const [loading, setLoading] = useState(false);
  const [operation, setOperation] = useState<'start' | 'stop' | null>(null);
  const [guard, setGuard] = useState<GuardStatus>(loadGuardConfig);
  const [autoStart, setAutoStart] = useState(false);
  const [showCommandPanel, setShowCommandPanel] = useState(false);
  const [runMode, setRunMode] = useState<RunMode>('global');
  const [sandboxConfig, setSandboxConfig] = useState<SandboxConfig>({
    enabled: false,
    node_path: '',
    openclaw_path: '',
    data_dir: '',
  });
  const [sandboxValid, setSandboxValid] = useState(false);
  const [diagnostic, setDiagnostic] = useState<DiagnosticResult | null>(null);
  const [diagnosing, setDiagnosing] = useState(false);
  const [fixing, setFixing] = useState<string | null>(null);
  const guardTimerRef = useRef<number | null>(null);

  // Check status on mount
  useEffect(() => {
    checkStatus();
    checkAutoStart();
    checkSandboxConfig();
    runDiagnosticCheck();
    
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

    // Listen for gateway started/stopped events to update loading state
    // 注意：不再调用 checkStatus()，因为它会设置 loading=true 导致按钮闪烁
    // 监听启动进度事件
    listen('gateway-starting', () => {
      setOperation('start');
      setLoading(false); // 避免显示"检测中"
    });
    listen('gateway-started', () => {
      setStatus(prev => ({ ...prev, running: true, installed: true, error: null }));
      setLoading(false);
      setOperation(null);
    });
    listen('gateway-stopped', () => {
      setStatus(prev => ({ ...prev, running: false, error: null }));
      setLoading(false);
      setOperation(null);
    });
    listen('gateway-failed', () => {
      setStatus(prev => ({ ...prev, error: '启动失败', running: false }));
      setLoading(false);
      setOperation(null);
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

  // 检查沙盒配置
  const checkSandboxConfig = async () => {
    try {
      // 获取运行模式
      const mode = await getRunMode();
      setRunMode(mode);

      // 获取沙盒配置
      const config = await getSandboxConfig();
      setSandboxConfig(config);

      // 检查路径是否有效
      if (config.node_path || config.openclaw_path) {
        const valid = await checkSandboxPaths(config);
        setSandboxValid(valid);
      }
    } catch (e) {
      console.error('Failed to check sandbox config:', e);
    }
  };

  // 保存沙盒配置
  const saveSandboxConfig = async (config: SandboxConfig) => {
    const success = await saveSandboxConfigToBackend(config);
    if (success) {
      // 更新本地状态
      setSandboxConfig(config);
      // 重新检查有效性
      const valid = await checkSandboxPaths(config);
      setSandboxValid(valid);
    }
    return success;
  };

  // 运行诊断
  const runDiagnosticCheck = async () => {
    setDiagnosing(true);
    try {
      const result = await runDiagnostics();
      setDiagnostic(result);
    } catch (e) {
      console.error('Diagnostic failed:', e);
    }
    setDiagnosing(false);
  };

  // 修复问题
  const handleFix = async (issueCode: string) => {
    setFixing(issueCode);
    try {
      const result = await fixIssue(issueCode);
      alert(result);
      // 重新诊断
      await runDiagnosticCheck();
      // 刷新状态
      await checkStatus();
    } catch (e) {
      alert('修复失败: ' + e);
    }
    setFixing(null);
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
    setOperation('start');
    setStatus(prev => ({ ...prev, error: null })); // 清除之前的错误
    try {
      await invoke('start_gateway_command');
      // 后备超时：35秒后强制重置状态（后端最多30秒检测，留5秒缓冲）
      setTimeout(() => {
        setLoading(false);
        setOperation(null);
        // 超时后检查实际状态
        checkStatus();
      }, 35000);
    } catch (e) {
      console.error('Failed to start:', e);
      setLoading(false);
      setOperation(null);
      // 直接在状态图显示错误
      setStatus(prev => ({ ...prev, error: '启动命令执行失败' }));
    }
  };

  // 停止 Gateway
  const handleStop = async () => {
    setLoading(true);
    setOperation('stop');
    try {
      await invoke('stop_gateway_command');
      // 后备超时：10秒后强制重置状态（停止通常很快）
      setTimeout(() => {
        setLoading(false);
        setOperation(null);
        checkStatus();
      }, 10000);
    } catch (e) {
      console.error('Failed to stop:', e);
      setLoading(false);
      setOperation(null);
      // 直接在状态图显示错误
      setStatus(prev => ({ ...prev, error: '停止命令执行失败' }));
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <div className="home">
            <div className="logo">🦐</div>
            <h1>龙虾助手</h1>
            <p className="subtitle">OpenClaw 桌面运维工具</p>
            
            {/* 大字状态指示器 */}
            <div className={`big-status ${status.running ? 'running' : (status.error ? 'error' : 'stopped')}`}>
              <div className="big-status-icon">
                {status.error ? '❌' : (status.running ? '✅' : '⏹️')}
              </div>
              <div className="big-status-text">
                {status.error || (operation === 'start' ? '启动中...' : (loading ? '检测中...' : (status.running ? '运行正常' : '未运行')))}
              </div>
              {status.running && <div className="big-status-version">{status.version}</div>}
            </div>
            
            <div className="status-card">
              <div className="status-item">
                <span className="label">运行状态</span>
                <span className={`value ${status.running ? 'success' : (status.error ? 'error' : 'warning')}`}>
                  {status.error || (operation === 'start' ? '启动中...' : (loading ? '检测中...' : (status.running ? '运行中' : '未运行')))}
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
                  disabled={loading || operation === 'start'}
                >
                  {operation === 'start' ? '启动中...' : (loading ? '检测中...' : '启动')}
                </button>
              ) : (
                <button
                  className="btn-warning"
                  onClick={handleStop}
                  disabled={loading || operation === 'stop'}
                >
                  {operation === 'stop' ? '停止中...' : (loading ? '检测中...' : '停止')}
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

      case 'status':
        return (
          <div className="status">
            <h2>📊 状态监控</h2>

            {/* 诊断运行状态 */}
            <div className="diagnostic-header">
              <button
                className="btn-primary"
                onClick={runDiagnosticCheck}
                disabled={diagnosing}
              >
                {diagnosing ? '诊断中...' : '🔍 重新诊断'}
              </button>
            </div>

            {/* 整体状态 */}
            {diagnostic && (
              <div className="diagnostic-summary">
                <div className={`status-overview ${diagnostic.overall_status}`}>
                  {diagnostic.overall_status === 'ok' && '✅ 运行正常'}
                  {diagnostic.overall_status === 'warning' && '⚠️ 存在警告'}
                  {diagnostic.overall_status === 'error' && '❌ 存在错误'}
                </div>
              </div>
            )}

            {/* 问题列表 */}
            {diagnostic && diagnostic.issues.length > 0 && (
              <div className="issues-list">
                <h3>检测到的问题</h3>
                {diagnostic.issues.map((issue, index) => (
                  <div key={index} className={`issue-card ${issue.severity}`}>
                    <div className="issue-header">
                      <span className={`issue-severity ${issue.severity}`}>
                        {issue.severity === 'error' && '🔴 错误'}
                        {issue.severity === 'warning' && '🟡 警告'}
                        {issue.severity === 'info' && '🔵 提示'}
                      </span>
                      <span className="issue-title">{issue.title}</span>
                    </div>
                    <p className="issue-description">{issue.description}</p>
                    {issue.fix_action !== 'none' && (
                      <button
                        className="btn-fix"
                        onClick={() => handleFix(issue.fix_action)}
                        disabled={fixing === issue.fix_action}
                      >
                        {fixing === issue.fix_action ? '修复中...' : '🔧 一键修复'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {diagnostic && diagnostic.issues.length === 0 && (
              <div className="no-issues">
                <p>🎉 未检测到问题</p>
              </div>
            )}

            {/* 当前运行状态 */}
            <div className="config-section">
              <h3>当前状态</h3>
              <div className="status-item">
                <span className="label">Gateway</span>
                <span className={`value ${status.running ? 'success' : 'error'}`}>
                  {status.running ? '运行中' : '未运行'}
                </span>
              </div>
              <div className="status-item">
                <span className="label">版本</span>
                <span className="value">{status.version}</span>
              </div>
              <div className="status-item">
                <span className="label">端口</span>
                <span className="value">{status.gatewayPort}</span>
              </div>
              <div className="status-item">
                <span className="label">运行模式</span>
                <span className="value">
                  {runMode === 'global' && '🌐 全局'}
                  {runMode === 'sandbox' && '📦 便携'}
                  {runMode === 'sandbox_auto' && '📦 便携(自动)'}
                  {runMode === 'sandbox_disabled' && '⚠️ 便携未配置'}
                </span>
              </div>
            </div>
          </div>
        );

      case 'config':
        return (
          <div className="config">
            <h2>⚙️ 配置管理</h2>

            {/* 运行模式显示 */}
            <div className="config-section">
              <h3>运行模式</h3>
              <div className="run-mode-display">
                <span className={`mode-badge ${runMode.includes('sandbox') ? 'sandbox' : 'global'}`}>
                  {runMode === 'global' && '🌐 全局模式'}
                  {runMode === 'sandbox' && '📦 便携模式'}
                  {runMode === 'sandbox_auto' && '📦 便携模式 (自动检测)'}
                  {runMode === 'sandbox_disabled' && '⚠️ 便携模式 (未配置)'}
                </span>
                {runMode === 'sandbox_disabled' && (
                  <p className="mode-hint">请配置下方的沙盒路径</p>
                )}
              </div>
            </div>

            {/* 沙盒配置 */}
            <div className="config-section">
              <h3>📦 沙盒/便携模式配置</h3>
              <p className="config-desc">配置本地 Node.js 和 OpenClaw 路径，无需全局安装</p>

              <div className="channel-toggle">
                <span>启用沙盒模式</span>
                <input
                  type="checkbox"
                  checked={sandboxConfig.enabled}
                  onChange={(e) => {
                    const newConfig = { ...sandboxConfig, enabled: e.target.checked };
                    setSandboxConfig(newConfig);
                    saveSandboxConfig(newConfig);
                  }}
                />
              </div>

              <div className="config-item">
                <label>Node.js 路径</label>
                <input
                  type="text"
                  value={sandboxConfig.node_path}
                  placeholder="例如: 桌面\AClaw\node\node.exe"
                  onChange={(e) => setSandboxConfig({ ...sandboxConfig, node_path: e.target.value })}
                  onBlur={() => saveSandboxConfig(sandboxConfig)}
                />
              </div>

              <div className="config-item">
                <label>OpenClaw 目录</label>
                <input
                  type="text"
                  value={sandboxConfig.openclaw_path}
                  placeholder="例如: 桌面\AClaw\openclaw"
                  onChange={(e) => setSandboxConfig({ ...sandboxConfig, openclaw_path: e.target.value })}
                  onBlur={() => saveSandboxConfig(sandboxConfig)}
                />
              </div>

              <div className="config-item">
                <label>数据目录</label>
                <input
                  type="text"
                  value={sandboxConfig.data_dir}
                  placeholder="例如: 桌面\AClaw\data"
                  onChange={(e) => setSandboxConfig({ ...sandboxConfig, data_dir: e.target.value })}
                  onBlur={() => saveSandboxConfig(sandboxConfig)}
                />
              </div>

              <button
                className="btn-secondary"
                onClick={async () => {
                  const valid = await checkSandboxPaths(sandboxConfig);
                  setSandboxValid(valid);
                  if (valid) {
                    alert('路径验证通过 ✓');
                  } else {
                    alert('路径验证失败，请检查 Node.js 和 OpenClaw 是否正确安装');
                  }
                }}
              >
                验证路径
              </button>

              {sandboxValid && (
                <div className="valid-indicator">✓ 路径有效</div>
              )}
            </div>

            {/* 基础配置 */}
            <div className="config-section">
              <h3>基础配置</h3>
              <div className="config-item">
                <label>Gateway 端口</label>
                <input type="number" defaultValue={status.gatewayPort} />
              </div>
            </div>

            {/* 守护配置 */}
            <div className="config-section">
              <h3>🛡️ 守护配置</h3>
              <div className="channel-toggle">
                <span>启用守护</span>
                <input
                  type="checkbox"
                  checked={guard.enabled}
                  onChange={toggleGuard}
                />
              </div>
              <div className="config-item">
                <label>检查间隔 (秒)</label>
                <input type="number" defaultValue="10" />
              </div>
            </div>

            <button className="btn-primary">保存配置</button>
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

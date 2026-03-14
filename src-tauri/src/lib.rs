use serde::{Deserialize, Serialize};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{
    image::Image,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tokio::sync::Mutex;
use tokio::time::Duration;

// 日志文件路径
fn get_log_path() -> PathBuf {
    let home = std::env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string());
    let mut path = PathBuf::from(home);
    path.push("Desktop");
    path.push("AClaw");
    path.push("logs");
    path.push("aclaw.log");
    path
}

// 写入日志
fn write_log(msg: &str) {
    let log_path = get_log_path();
    if let Some(parent) = log_path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(mut file) = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
    {
        let timestamp = chrono::Local::now().format("%Y-%m-%d %H:%M:%S");
        let _ = writeln!(file, "[{}] {}", timestamp, msg);
    }
}

// 守护进程配置
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GuardConfig {
    pub enabled: bool,
    pub check_interval_secs: u64,
    pub gateway_url: String,
}

impl Default for GuardConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            check_interval_secs: 10,
            gateway_url: "http://127.0.0.1:18789".to_string(),
        }
    }
}

// 守护进程状态
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GuardStatus {
    pub enabled: bool,
    pub is_running: bool,
    pub last_check: Option<String>,
}

// 守护进程状态管理
pub struct GuardState {
    config: Mutex<GuardConfig>,
    is_running: AtomicBool,
    app_handle: Mutex<Option<AppHandle>>,
    guard_bypass: Mutex<bool>, // 守护绕过标记，true 时跳过守护检测
    last_start_time: Mutex<u64>, // 上次启动时间戳（秒）
    consecutive_failures: Mutex<u32>, // 连续启动失败次数
}

impl GuardState {
    pub fn new() -> Self {
        Self {
            config: Mutex::new(GuardConfig::default()),
            is_running: AtomicBool::new(false),
            app_handle: Mutex::new(None),
            guard_bypass: Mutex::new(false),
            last_start_time: Mutex::new(0),
            consecutive_failures: Mutex::new(0),
        }
    }
}

fn get_config_dir() -> PathBuf {
    let home = std::env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string());
    let mut path = PathBuf::from(home);
    path.push("Desktop");
    path.push("AClaw");
    path.push("config");
    path
}

fn get_guard_config_path() -> PathBuf {
    let mut path = get_config_dir();
    path.push("guard.json");
    path
}

fn load_guard_config() -> GuardConfig {
    let config_path = get_guard_config_path();
    if config_path.exists() {
        if let Ok(content) = fs::read_to_string(&config_path) {
            if let Ok(config) = serde_json::from_str(&content) {
                return config;
            }
        }
    }
    GuardConfig::default()
}

fn save_guard_config(config: &GuardConfig) -> Result<(), String> {
    let config_dir = get_config_dir();
    if !config_dir.exists() {
        fs::create_dir_all(&config_dir).map_err(|e| e.to_string())?;
    }
    let config_path = get_guard_config_path();
    let content = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
    fs::write(&config_path, content).map_err(|e| e.to_string())?;
    Ok(())
}

async fn check_gateway_running(url: &str) -> bool {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(3))
        .build()
        .unwrap_or_default();
    
    match client.get(format!("{}/health", url)).send().await {
        Ok(response) => response.status().is_success(),
        Err(_) => false,
    }
}

// 获取程序所在目录的辅助函数
fn get_app_dir() -> std::path::PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|p| p.to_path_buf()))
        .unwrap_or_else(|| std::path::PathBuf::from("."))
}

async fn start_gateway(state: Arc<GuardState>) -> Result<(), String> {
    let app_dir = get_app_dir();
    let local_node = app_dir.join("node").join("node.exe");
    let local_openclaw = app_dir.join("openclaw").join("node_modules").join("openclaw").join("openclaw.mjs");
    
    // 检查本地是否存在便携版
    let use_local = local_node.exists() && local_openclaw.exists();
    
    let node_path = if use_local {
        local_node.to_string_lossy().to_string()
    } else {
        "node".to_string() // 使用系统 Node.js
    };
    
    let openclaw_path = if use_local {
        local_openclaw.to_string_lossy().to_string()
    } else {
        "openclaw".to_string() // 使用系统 OpenClaw
    };
    
    write_log(&format!("使用 OpenClaw 路径: {}", openclaw_path));
    write_log("执行命令(静默): openclaw gateway --port 18789");
    
    // 清除守护 bypass 模式
    {
        let mut bypass = state.guard_bypass.lock().await;
        *bypass = false;
        write_log("守护 bypass 已清除");
    }
    
    // 构建命令
    let cmd = if use_local {
        // 使用 cmd /c 来运行，避免 PowerShell 转义问题
        let node_cmd = node_path.replace("\\", "\\\\");
        let openclaw_cmd = openclaw_path.replace("\\", "\\\\");
        format!("\"{}\" \"{}\" gateway --port 18789", node_cmd, openclaw_cmd)
    } else {
        "openclaw gateway --port 18789".to_string()
    };
    

    if use_local {
        // 使用 PowerShell Start-Process -WindowStyle Hidden 静默启动
        let node_exe = local_node.to_string_lossy();
        let openclaw_mjs = local_openclaw.to_string_lossy();

        let ps_cmd = format!(
            "Start-Process -FilePath '{}' -ArgumentList '{}','gateway','--port','18789' -WindowStyle Hidden -PassThru",
            node_exe, openclaw_mjs
        );

        write_log(&format!("启动命令(隐藏): {}", ps_cmd));

        let output = tokio::process::Command::new("powershell")
            .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &ps_cmd])
            .output()
            .await
            .map_err(|e| {
                let msg = format!("启动 Gateway 失败: {}", e);
                write_log(&msg);
                msg
            })?;

        if output.status.success() {
            write_log("Gateway 进程已启动(隐藏)");
            Ok(())
        } else {
            let stderr = String::from_utf8_lossy(&output.stderr);
            let msg = format!("启动失败: {}", stderr);
            write_log(&msg);
            Err(msg)
        }
    } else {
        let output = tokio::process::Command::new("powershell")
            .args(["-Command", "Start-Process openclaw -ArgumentList 'gateway,--port,18789' -WindowStyle Hidden"])
            .output()
            .await
            .map_err(|e| {
                let msg = format!("启动 Gateway 失败: {}", e);
                write_log(&msg);
                msg
            })?;
        
        if output.status.success() {
            write_log("Gateway 启动成功(静默)");
            Ok(())
        } else {
            let stdout = String::from_utf8_lossy(&output.stdout);
            let stderr = String::from_utf8_lossy(&output.stderr);
            let msg = format!("启动失败: stdout={}, stderr={}", stdout, stderr);
            write_log(&msg);
            Err(msg)
        }
    }
}

// 停止 Gateway
async fn stop_gateway(state: Arc<GuardState>) -> Result<(), String> {
    let app_dir = get_app_dir();
    let local_openclaw = app_dir.join("openclaw").join("node_modules").join("openclaw").join("openclaw.mjs");
    
    // 检查本地是否存在便携版
    let use_local = local_openclaw.exists();
    
    let openclaw_path = if use_local {
        local_openclaw.to_string_lossy().to_string()
    } else {
        "openclaw".to_string()
    };
    
    write_log("手动停止 Gateway，设置守护 bypass");
    
    // 先设置守护 bypass = true（跳过守护检测）
    {
        let mut bypass = state.guard_bypass.lock().await;
        *bypass = true;
        write_log("守护已设置为 bypass 模式");
    }
    
    // 首先尝试使用 openclaw gateway stop 命令
    if use_local {
        let node_path = app_dir.join("node").join("node.exe").to_string_lossy().to_string();
        let _ = tokio::process::Command::new("powershell")
            .args(["-Command", &format!("& '{}' '{}' gateway stop", node_path, openclaw_path)])
            .output()
            .await;
    } else {
        let _ = tokio::process::Command::new("openclaw")
            .args(["gateway", "stop"])
            .output()
            .await;
    }
    
    // 等待一下
    tokio::time::sleep(Duration::from_secs(1)).await;
    
    // 直接通过端口终止进程
    let kill_result = tokio::process::Command::new("powershell")
        .args(["-Command", 
            "$p = netstat -ano | findstr ':18789.*LISTENING' | select -First 1; if($p -match '\\s(\\d+)\\s*$'){ taskkill /F /PID $Matches[1] }"])
        .output()
        .await;
    
    match kill_result {
        Ok(output) => {
            let stdout = String::from_utf8_lossy(&output.stdout);
            write_log(&format!("停止结果: {}", stdout));
        }
        Err(e) => {
            write_log(&format!("停止命令执行失败: {}", e));
        }
    }
    
    write_log("Gateway 已停止，守护 bypass 已开启");
    Ok(())
}

async fn guard_monitor_task(state: Arc<GuardState>) {
    // 基础等待时间（秒）- 启动后等待时间
    const INITIAL_WAIT_SECS: u64 = 30;
    // 最大等待时间（秒）- 渐进式增加到这个上限
    const MAX_WAIT_SECS: u64 = 120;
    // 检查间隔（秒）
    const CHECK_INTERVAL_SECS: u64 = 10;

    loop {
        tokio::time::sleep(Duration::from_secs(CHECK_INTERVAL_SECS)).await;

        let config = state.config.lock().await.clone();
        if !config.enabled {
            continue;
        }

        // 检查守护是否处于 bypass 模式
        let bypass = *state.guard_bypass.lock().await;
        if bypass {
            // bypass 模式下跳过守护检测
            continue;
        }

        // 获取当前时间和上次启动时间
        let current_time = std::time::SystemTime::now()
            .duration_since(std::time::SystemTime::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();

        let last_start_time = *state.last_start_time.lock().await;
        let consecutive_failures = *state.consecutive_failures.lock().await;

        // 计算等待时间：基础等待 + 渐进增加（连续失败越多，等待越久）
        let wait_time = std::cmp::min(
            INITIAL_WAIT_SECS + (consecutive_failures as u64) * 30,
            MAX_WAIT_SECS
        );

        // 如果刚启动不超过 wait_time 秒，跳过这次检查（让 Gateway 有时间启动）
        if current_time - last_start_time < wait_time {
            write_log(&format!("启动冷却中 (等待{}秒)...", wait_time - (current_time - last_start_time)));
            continue;
        }

        let is_running = check_gateway_running(&config.gateway_url).await;
        state.is_running.store(is_running, Ordering::SeqCst);

        if !is_running {
            write_log("Gateway 未运行，正在尝试启动...");

            // 记录启动尝试时间
            {
                let mut last_start = state.last_start_time.lock().await;
                *last_start = current_time;
            }

            if let Err(e) = start_gateway(state.clone()).await {
                log::error!("启动 Gateway 失败: {}", e);
                // 增加连续失败计数
                let mut failures = state.consecutive_failures.lock().await;
                *failures += 1;
                write_log(&format!("启动失败，连续失败次数: {}", *failures));
            } else {
                log::info!("Gateway 已启动");
                // 重置连续失败计数
                let mut failures = state.consecutive_failures.lock().await;
                *failures = 0;
                write_log("连续失败计数已重置");
            }
        } else {
            // Gateway 运行正常，重置连续失败计数
            let mut failures = state.consecutive_failures.lock().await;
            if *failures > 0 {
                *failures = 0;
                write_log("Gateway 恢复正常，连续失败计数已重置");
            }
        }

        if let Some(app_handle) = state.app_handle.lock().await.as_ref() {
            let _ = app_handle.emit("guard-status-changed", GuardStatus {
                enabled: config.enabled,
                is_running: check_gateway_running(&config.gateway_url).await,
                last_check: Some(format!("{}", std::time::SystemTime::now()
                    .duration_since(std::time::SystemTime::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_secs())),
            });
        }
    }
}

#[tauri::command]
async fn get_guard_config(state: State<'_, Arc<GuardState>>) -> Result<GuardConfig, String> {
    let config = state.config.lock().await;
    Ok(config.clone())
}

#[tauri::command]
async fn set_guard_config(
    state: State<'_, Arc<GuardState>>,
    config: GuardConfig,
) -> Result<(), String> {
    let mut current_config = state.config.lock().await;
    *current_config = config.clone();
    save_guard_config(&config)?;
    Ok(())
}

#[tauri::command]
async fn get_guard_status(state: State<'_, Arc<GuardState>>) -> Result<GuardStatus, String> {
    let config = state.config.lock().await.clone();
    let is_running = state.is_running.load(Ordering::SeqCst);
    Ok(GuardStatus {
        enabled: config.enabled,
        is_running,
        last_check: Some(format!("{}", std::time::SystemTime::now()
            .duration_since(std::time::SystemTime::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs())),
    })
}

#[tauri::command]
async fn check_gateway_status(state: State<'_, Arc<GuardState>>) -> Result<bool, String> {
    let config = state.config.lock().await.clone();
    let is_running = check_gateway_running(&config.gateway_url).await;
    state.is_running.store(is_running, Ordering::SeqCst);
    Ok(is_running)
}

// 获取 OpenClaw 版本
#[tauri::command]
async fn get_openclaw_version() -> Result<String, String> {
    let app_dir = get_app_dir();
    let local_node = app_dir.join("node").join("node.exe");
    let local_openclaw = app_dir.join("openclaw").join("node_modules").join("openclaw").join("openclaw.mjs");

    // 检查本地是否存在便携版
    let use_local = local_node.exists() && local_openclaw.exists();

    // 使用 PowerShell -WindowStyle Hidden 隐藏控制台窗口
    let output = if use_local {
        let node_path = local_node.to_string_lossy();
        let openclaw_path = local_openclaw.to_string_lossy();
        tokio::process::Command::new("powershell")
            .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &format!("& '{}' '{}' --version", node_path, openclaw_path)])
            .output()
            .await
    } else {
        tokio::process::Command::new("powershell")
            .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", "openclaw --version"])
            .output()
            .await
    };

    match output {
        Ok(result) => {
            if result.status.success() {
                let version = String::from_utf8_lossy(&result.stdout).trim().to_string();
                Ok(version)
            } else {
                Ok("未知".to_string())
            }
        }
        Err(_) => Ok("未知".to_string())
    }
}

#[tauri::command]
async fn start_gateway_command(state: State<'_, Arc<GuardState>>) -> Result<(), String> {
    // 手动启动时，更新启动时间并重置失败计数
    let current_time = std::time::SystemTime::now()
        .duration_since(std::time::SystemTime::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    {
        let mut last_start = state.last_start_time.lock().await;
        *last_start = current_time;
    }
    {
        let mut failures = state.consecutive_failures.lock().await;
        *failures = 0;
    }

    start_gateway(state.inner().clone()).await
}

#[tauri::command]
async fn stop_gateway_command(state: State<'_, Arc<GuardState>>) -> Result<(), String> {
    stop_gateway(state.inner().clone()).await
}

#[tauri::command]
async fn set_guard_enabled(
    state: State<'_, Arc<GuardState>>,
    enabled: bool,
) -> Result<(), String> {
    // 清除守护 bypass 模式，恢复正常守护逻辑
    {
        let mut bypass = state.guard_bypass.lock().await;
        *bypass = false;
    }
    write_log("守护状态切换，bypass 已清除");
    
    let mut config = state.config.lock().await;
    config.enabled = enabled;
    save_guard_config(&config)?;
    Ok(())
}

// 本地安装 Node.js
#[tauri::command]
async fn install_nodejs_local() -> Result<String, String> {
    let home = std::env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string());
    let offline_dir = format!("{}/Desktop/AClaw/offline", home);
    
    let msi_path = std::fs::read_dir(&offline_dir)
        .ok()
        .and_then(|entries| {
            entries.filter_map(|e| e.ok())
                .map(|e| e.path())
                .find(|p| p.extension().map(|e| e.to_str() == Some("msi")).unwrap_or(false))
        });
    
    match msi_path {
        Some(path) => {
            let path_str = path.to_string_lossy().to_string();
            write_log(&format!("安装: {}", path_str));
            let result = tokio::process::Command::new("msiexec")
                .args(["/i", &path_str, "/quiet", "/norestart"])
                .output()
                .await
                .map_err(|e| format!("失败: {}", e))?;
            if result.status.success() {
                tokio::time::sleep(Duration::from_secs(15)).await;
                Ok("Node.js 安装成功".to_string())
            } else {
                Err("安装失败".to_string())
            }
        }
        None => Err("未找到安装包".to_string())
    }
}

// 安装 OpenClaw
#[tauri::command]
async fn install_openclaw() -> Result<(), String> {
    let result = tokio::process::Command::new("npm")
        .args(["install", "-g", "openclaw"])
        .output()
        .await
        .map_err(|e| format!("失败: {}", e))?;
    if result.status.success() {
        Ok(())
    } else {
        Err("npm install 失败".to_string())
    }
}

// 开机自启动命令 - 使用 PowerShell 调用管理员权限
#[tauri::command]
async fn get_autostart_enabled() -> Result<bool, String> {
    // 先检查任务计划
    let task_output = tokio::process::Command::new("schtasks")
        .args(["/Query", "/TN", "AClaw_AutoStart"])
        .output()
        .await;
    
    if let Ok(output) = task_output {
        if output.status.success() {
            return Ok(true);
        }
    }
    
    // 检查注册表
    let reg_output = tokio::process::Command::new("reg")
        .args(["query", r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run", "/v", "AClaw"])
        .output()
        .await
        .map_err(|e| e.to_string())?;
    
    Ok(reg_output.status.success())
}

#[tauri::command]
async fn set_autostart_enabled(enabled: bool) -> Result<bool, String> {
    let exe_path = std::env::current_exe()
        .map_err(|e| format!("获取程序路径失败: {}", e))?;
    
    let exe_path_str = exe_path.to_string_lossy().to_string();
    
    // 先清理旧的设置
    let _ = tokio::process::Command::new("schtasks")
        .args(["/Delete", "/TN", "AClaw_AutoStart", "/F"])
        .output()
        .await;
    
    if enabled {
        // 静默尝试创建任务计划（不需要管理员权限的用户级任务）
        let runas_script = format!(
            r#"schtasks /Create /TN "AClaw_AutoStart" /SC ONLOGON /TR "\"{}\"" /F"#,
            exe_path_str
        );
        
        let result = tokio::process::Command::new("cmd")
            .args(["/C", &runas_script])
            .output()
            .await;
        
        // 等待一下
        tokio::time::sleep(Duration::from_millis(500)).await;
        
        // 验证
        let check = tokio::process::Command::new("schtasks")
            .args(["/Query", "/TN", "AClaw_AutoStart"])
            .output()
            .await;
        
        let success = check.map(|c| c.status.success()).unwrap_or(false);
        write_log(&format!("开机自启动: {}", if success { "已开启" } else { "开启失败（需要管理员权限）" }));
        
        Ok(success)
    } else {
        // 关闭开机自启动
        let ps_script = r#"Unregister-ScheduledTask -TaskName "AClaw_AutoStart" -Confirm:$false"#;
        
        let _ = tokio::process::Command::new("powershell")
            .args(["-ExecutionPolicy", "Bypass", "-Command", ps_script])
            .output()
            .await;
        
        write_log("开机自启动: 已关闭");
        
        Ok(true)
    }
}

// 创建托盘菜单
fn create_tray_menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let show_i = MenuItem::with_id(app, "show", "显示主窗口", true, None::<&str>)?;
    let start_i = MenuItem::with_id(app, "start", "🚀 启动 Gateway", true, None::<&str>)?;
    let stop_i = MenuItem::with_id(app, "stop", "⏹️ 停止 Gateway", true, None::<&str>)?;
    let guard_i = MenuItem::with_id(app, "guard", "🛡️ 开启/关闭守护", true, None::<&str>)?;
    let autostart_i = MenuItem::with_id(app, "autostart", "⚡ 开机自启动", true, None::<&str>)?;
    let quit_i = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
    
    Menu::with_items(app, &[&show_i, &start_i, &stop_i, &guard_i, &autostart_i, &quit_i])
}

// 发送托盘通知
fn send_notification(app: &AppHandle, title: &str, body: &str) {
    use tauri::Emitter;
    let _ = app.emit("show-notification", serde_json::json!({
        "title": title,
        "body": body
    }));
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    write_log("AClaw 启动中...");
    log::info!("AClaw 守护进程启动中...");
    
    let guard_state = Arc::new(GuardState::new());
    let guard_state_clone = guard_state.clone();
    
    let loaded_config = load_guard_config();
    {
        let mut config = guard_state.config.blocking_lock();
        *config = loaded_config;
    }
    
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            write_log("检测到多开尝试，显示已有窗口");
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            // 当尝试启动第二个实例时，显示并聚焦现有窗口
            write_log("检测到多开尝试，显示已有窗口");
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .manage(guard_state)
        .setup(move |app| {
            let window = app.get_webview_window("main").unwrap();
            window.set_title("AClaw 龙虾管家").unwrap();
            
            // 创建托盘菜单
            let menu = create_tray_menu(app.handle())?;
            
            // 创建托盘图标 (使用内置图标)
            let icon = Image::from_bytes(include_bytes!("../icons/icon.png"))
                .unwrap_or_else(|_| Image::new(&[0u8; 4], 1, 1));
            
            let _tray = TrayIconBuilder::new()
                .icon(icon)
                .menu(&menu)
                .tooltip("AClaw 龙虾管家")
                .on_menu_event(|app, event| {
                    match event.id.as_ref() {
                        "show" => {
                            if let Some(window) = app.get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                        "start" => {
                            write_log("托盘菜单: 启动 Gateway");
                            let app_clone = app.clone();
                            tauri::async_runtime::spawn(async move {
                                let state = app_clone.state::<Arc<GuardState>>();
                                if let Err(e) = start_gateway(state.inner().clone()).await {
                                    write_log(&format!("启动失败: {}", e));
                                } else {
                                    let _ = app_clone.emit("gateway-started", ());
                                }
                            });
                        }
                        "stop" => {
                            write_log("托盘菜单: 停止 Gateway");
                            let app_clone = app.clone();
                            tauri::async_runtime::spawn(async move {
                                let state = app_clone.state::<Arc<GuardState>>();
                                if let Err(e) = stop_gateway(state.inner().clone()).await {
                                    write_log(&format!("停止失败: {}", e));
                                } else {
                                    let _ = app_clone.emit("gateway-stopped", ());
                                }
                            });
                        }
                        "guard" => {
                            // 切换守护状态
                            let _ = app.emit("toggle-guard", ());
                        }
                        "autostart" => {
                            // 切换开机自启动状态
                            write_log("托盘菜单: 切换开机自启动");
                            let app_clone = app.clone();
                            tauri::async_runtime::spawn(async move {
                                match get_autostart_enabled().await {
                                    Ok(current) => {
                                        match set_autostart_enabled(!current).await {
                                            Ok(_) => {
                                                let status = if !current { "已开启" } else { "已关闭" };
                                                write_log(&format!("开机自启动: {}", status));
                                                let _ = app_clone.emit("autostart-changed", !current);
                                            }
                                            Err(e) => {
                                                write_log(&format!("切换开机自启动失败: {}", e));
                                            }
                                        }
                                    }
                                    Err(e) => {
                                        write_log(&format!("获取开机自启动状态失败: {}", e));
                                    }
                                }
                            });
                        }
                        "quit" => {
                            write_log("用户点击退出，程序关闭");
                            app.exit(0);
                        }
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                })
                .build(app)?;
            
            // 处理窗口关闭事件 - 最小化到托盘而不是退出
            let window_clone = window.clone();
            window.on_window_event(move |event| {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window_clone.hide();
                    write_log("窗口关闭，已最小化到托盘");
                }
            });
            
            // 保存 AppHandle
            let app_handle = app.handle().clone();
            let state_clone = guard_state_clone.clone();
            tauri::async_runtime::spawn(async move {
                let mut handle = state_clone.app_handle.lock().await;
                *handle = Some(app_handle);
            });
            
            // 启动守护监控任务
            let state_for_task = guard_state_clone.clone();
            tauri::async_runtime::spawn(async move {
                guard_monitor_task(state_for_task).await;
            });
            
            log::info!("守护进程初始化完成");
            write_log("守护进程初始化完成，窗口已创建，托盘已创建");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_guard_config,
            set_guard_config,
            get_guard_status,
            check_gateway_status,
            start_gateway_command,
            stop_gateway_command,
            set_guard_enabled,
            install_nodejs_local,
            install_openclaw,
            get_autostart_enabled,
            set_autostart_enabled,
            get_openclaw_version,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

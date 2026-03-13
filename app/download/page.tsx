export const metadata = {
  title: "下载 - AClaw 龙虾管家",
};

export default function DownloadPage() {
  return (
    <>
      <nav className="navbar">
        <div className="navbar-content">
          <a href="/" className="logo">🦐 AClaw</a>
          <div className="nav-links">
            <a href="/download">下载</a>
            <a href="/docs">文档</a>
            <a href="/blog">博客</a>
            <a href="https://github.com/openclaw" target="_blank">GitHub</a>
          </div>
        </div>
      </nav>

      <section style={{ paddingTop: '64px', minHeight: '100vh', padding: '120px 24px 80px' }}>
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <div style={{ fontSize: '64px', marginBottom: '16px' }}>🦐</div>
            <h1 style={{ fontSize: '40px', fontWeight: '700', marginBottom: '16px' }}>下载 AClaw 龙虾管家</h1>
            <p style={{ color: '#64748b', fontSize: '18px' }}>
              为你的桌面带来一只 AI 小龙虾助手
            </p>
          </div>

          <div style={{ display: 'grid', gap: '16px' }}>
            <div style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '4px' }}>🪟 Windows</h3>
                <p style={{ color: '#64748b', fontSize: '14px' }}>Windows 10/11 (x64)</p>
              </div>
              <a href="#" className="btn btn-primary">下载</a>
            </div>

            <div style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '4px' }}>🍎 macOS</h3>
                <p style={{ color: '#64748b', fontSize: '14px' }}>Apple Silicon / Intel</p>
              </div>
              <a href="#" className="btn btn-primary">下载</a>
            </div>

            <div style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '4px' }}>🐧 Linux</h3>
                <p style={{ color: '#64748b', fontSize: '14px' }}>Ubuntu / Debian / Fedora</p>
              </div>
              <a href="#" className="btn btn-primary">下载</a>
            </div>
          </div>

          <div style={{ marginTop: '48px', padding: '24px', background: '#fffbeb', borderRadius: '12px', border: '1px solid #fcd34d' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>⚠️ 系统要求</h3>
            <ul style={{ color: '#92400e', fontSize: '14px', lineHeight: '1.8', paddingLeft: '20px' }}>
              <li>Node.js 18.0 或更高版本</li>
              <li>至少 512MB 可用内存</li>
              <li>至少 1GB 可用磁盘空间</li>
            </ul>
          </div>

          <div style={{ marginTop: '32px', textAlign: 'center', color: '#94a3b8', fontSize: '14px' }}>
            <p>版本: 1.0.0 (开发中)</p>
          </div>
        </div>
      </section>
    </>
  );
}

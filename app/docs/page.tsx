export const metadata = {
  title: "文档 - AClaw 龙虾管家",
};

export default function DocsPage() {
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
            <div style={{ fontSize: '64px', marginBottom: '16px' }}>📖</div>
            <h1 style={{ fontSize: '40px', fontWeight: '700', marginBottom: '16px' }}>文档</h1>
            <p style={{ color: '#64748b', fontSize: '18px' }}>
              AClaw 龙虾管家的完整使用指南
            </p>
          </div>

          <div style={{ display: 'grid', gap: '24px' }}>
            <article style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '12px' }}>
                <a href="#quick-start" style={{ color: '#0f172a', textDecoration: 'none' }}>🚀 快速开始</a>
              </h2>
              <p style={{ color: '#64748b', lineHeight: '1.6' }}>
                在 5 分钟内完成 AClaw 的安装和配置，开始你的 AI 助手之旅。
              </p>
            </article>

            <article style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '12px' }}>
                <a href="#install" style={{ color: '#0f172a', textDecoration: 'none' }}>⚡ 一键安装</a>
              </h2>
              <p style={{ color: '#64748b', lineHeight: '1.6' }}>
                了解 AClaw 如何帮你自动检测环境、下载依赖、配置服务。
              </p>
            </article>

            <article style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '12px' }}>
                <a href="#config" style={{ color: '#0f172a', textDecoration: 'none' }}>⚙️ 配置指南</a>
              </h2>
              <p style={{ color: '#64748b', lineHeight: '1.6' }}>
                如何配置 AClaw，包括环境变量、配置文件和插件设置。
              </p>
            </article>

            <article style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '12px' }}>
                <a href="#monitor" style={{ color: '#0f172a', textDecoration: 'none' }}>📊 状态监控</a>
              </h2>
              <p style={{ color: '#64748b', lineHeight: '1.6' }}>
                实时监控 OpenClaw 运行状态，了解服务健康状况。
              </p>
            </article>

            <article style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '12px' }}>
                <a href="#troubleshoot" style={{ color: '#0f172a', textDecoration: 'none' }}>🔧 故障排查</a>
              </h2>
              <p style={{ color: '#64748b', lineHeight: '1.6' }}>
                常见问题与解决方案，自动诊断工具帮助你快速定位问题。
              </p>
            </article>

            <article style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '12px' }}>
                <a href="#upgrade" style={{ color: '#0f172a', textDecoration: 'none' }}>🚀 版本升级</a>
              </h2>
              <p style={{ color: '#64748b', lineHeight: '1.6' }}>
                如何检查更新并一键升级到最新版本。
              </p>
            </article>
          </div>
        </div>
      </section>
    </>
  );
}

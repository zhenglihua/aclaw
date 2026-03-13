import Link from "next/link";

export default function Home() {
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
    </>
  );
}

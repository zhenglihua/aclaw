export const metadata = {
  title: "博客 - AClaw 龙虾管家",
};

const posts = [
  {
    id: 1,
    title: "🦐 AClaw 龙虾管家正式发布！",
    date: "2026-03-12",
    excerpt: "一只帮你管理 OpenClaw 的 AI 小龙虾诞生了！一键安装、智能运维，让每个人都能轻松使用 AI 助手。",
  },
  {
    id: 2,
    title: "AClaw 品牌故事：为什么是一只小龙虾？",
    date: "2026-03-10",
    excerpt: "AClaw 中的 A 代表着 Auto、AI、Accessible 和 One——而 Claw 就是那只为你战斗的小龙虾。",
  },
  {
    id: 3,
    title: "快速开始：5 分钟搭建你的 AI 助手",
    date: "2026-03-05",
    excerpt: "本文将教你如何在 5 分钟内通过 AClaw 完成 OpenClaw 的安装和基本配置。",
  },
];

export default function BlogPage() {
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
            <div style={{ fontSize: '64px', marginBottom: '16px' }}>📝</div>
            <h1 style={{ fontSize: '40px', fontWeight: '700', marginBottom: '16px' }}>博客</h1>
            <p style={{ color: '#64748b', fontSize: '18px' }}>
              AClaw 的最新动态和技术分享
            </p>
          </div>

          <div style={{ display: 'grid', gap: '24px' }}>
            {posts.map((post) => (
              <article 
                key={post.id} 
                style={{ background: 'white', border: '1px solid #fed7aa', borderRadius: '12px', padding: '24px', cursor: 'pointer' }}
              >
                <div style={{ color: '#f97316', fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>
                  {post.date}
                </div>
                <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '12px', color: '#0f172a' }}>
                  {post.title}
                </h2>
                <p style={{ color: '#64748b', lineHeight: '1.6' }}>
                  {post.excerpt}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

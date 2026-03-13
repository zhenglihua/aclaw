import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AClaw 龙虾管家 - 你的专属 AI 助手",
  description: "AClaw 龙虾管家 - 一键安装、智能运维，让桌面上的 AI 助手全天候为你工作",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}

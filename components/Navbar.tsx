import Link from "next/link";

export function Navbar() {
  return (
    <nav className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700">
              <span className="text-lg font-bold text-white">O</span>
            </div>
            <span className="text-xl font-bold text-gray-900">OpenClaw</span>
          </Link>
          <div className="hidden md:flex items-center gap-6">
            <Link href="/" className="text-sm font-medium text-gray-600 hover:text-blue-600 transition-colors">
              首页
            </Link>
            <Link href="/download" className="text-sm font-medium text-gray-600 hover:text-blue-600 transition-colors">
              下载
            </Link>
            <Link href="/docs" className="text-sm font-medium text-gray-600 hover:text-blue-600 transition-colors">
              文档
            </Link>
            <Link href="/blog" className="text-sm font-medium text-gray-600 hover:text-blue-600 transition-colors">
              博客
            </Link>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Link
            href="/download"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            立即下载
          </Link>
        </div>
      </div>
    </nav>
  );
}

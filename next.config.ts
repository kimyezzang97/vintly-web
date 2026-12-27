import type { NextConfig } from "next";

const devBackendOrigin = process.env.DEV_BACKEND_ORIGIN;

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
  },
  async rewrites() {
    // 로컬 개발(http://localhost:3000)에서 동일 출처로 API/쿠키를 테스트할 수 있도록 프록시
    if (!devBackendOrigin) return [];
    const target = devBackendOrigin.replace(/\/$/, "");
    return [
      { source: "/api/:path*", destination: `${target}/api/:path*` },
      { source: "/login", destination: `${target}/login` },
      { source: "/logout", destination: `${target}/logout` },
      { source: "/images/:path*", destination: `${target}/images/:path*` },
    ];
  },
};

export default nextConfig;

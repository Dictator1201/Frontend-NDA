/** @type {import('next').NextConfig} */
const nextConfig = {
  // 'standalone' => deploy as a Node server (ECS Fargate service behind the ALB).
  // Switch to output: 'export' if we decide on static S3 + CloudFront hosting.
  output: 'standalone',
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  // Compile internal workspace packages through Next.js — no dist/ build needed.
  transpilePackages: ['@arth/hooks'],
  // Auth-gated pages are dynamic (they read the session cookie). Don't let the client
  // Router Cache serve a stale, pre-auth-transition view on soft navigations.
  experimental: { staleTimes: { dynamic: 0 } },
  webpack(config, { isServer }) {
    // Tailwind v4's native node module (@tailwindcss/node) uses dynamic requires
    // that webpack can't chunk correctly with Next.js 14, causing "Cannot find
    // module './XXXX.js'" errors at runtime. Externalising it lets Node.js load
    // the native binary directly instead of trying to bundle it.
    if (isServer && Array.isArray(config.externals)) {
      config.externals.push('@tailwindcss/node', '@tailwindcss/oxide');
    }
    return config;
  },
  async redirects() {
    return [
      {
        source: '/portal/:token',
        destination: '/externalPortal/:token',
        permanent: true,
      },
    ];
  },
};
export default nextConfig;

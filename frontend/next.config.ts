import type { NextConfig } from 'next';
import { withPayload } from '@payloadcms/next/withPayload';

// The site needs no WordPress. An address here puts one behind it for whatever Next.js does not serve.
const LEGACY_ORIGIN = process.env.LEGACY_ORIGIN || 'none';

const nextConfig: NextConfig = {
  // Same URLs as WordPress: /ru/home/
  trailingSlash: true,
  // Self-contained server for the Docker image (see Dockerfile).
  output: 'standalone',
  // Content read from disk at render time (pages, posts, lists, projects) must ship with the server.
  outputFileTracingIncludes: { '/*': ['./src/content/**/*.json'] },
  // Never part of the server build: what the admin panel stores, and local secrets.
  outputFileTracingExcludes: { '/*': ['./cms-content/**', './cms-media/**', './cms-private/**', './uploads/**', './.env*'] },
  // The proxy buffers request bodies; past its default 10 MB, uploads to the media library would be cut off.
  experimental: { proxyClientMaxBodySize: '25mb' },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        // Not on uploaded files: this would replace the stricter policy src/app/bb-media gives SVG images.
        source: '/((?!wp-content/uploads/|bb-media/).*)',
        // Scripts are not restricted: the theme's inline ones could not run.
        headers: [{ key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self'" }],
      },
      // The theme's files do not change under the same address (?ver=…); without this browsers asked about each on every page.
      { source: '/:dir(wp-content/themes|wp-content/plugins|wp-includes)/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
      { source: '/cms-api/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      // With LEGACY_ORIGIN set, anything without a route or a file in public/ is served by that WordPress.
      // The trailing slash must reach WordPress: without it, WordPress redirects to its canonical URL
      // on its own origin, taking the visitor away from this site.
      // Without it (the default) src/proxy.ts serves the 404 page for unknown addresses.
      fallback:
        LEGACY_ORIGIN === 'none'
          ? []
          : [
              { source: '/:path+/', destination: `${LEGACY_ORIGIN}/:path+/` },
              { source: '/:path*', destination: `${LEGACY_ORIGIN}/:path*` },
            ],
    };
  },
};

// withPayload: the admin panel (Payload CMS, src/payload.config.ts) at /admin.
export default withPayload(nextConfig);

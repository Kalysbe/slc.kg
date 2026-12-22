import type { NextConfig } from 'next';
import { withPayload } from '@payloadcms/next/withPayload';

// The WordPress site that still serves everything not yet migrated (pages, media, admin-ajax).
const LEGACY_ORIGIN = process.env.LEGACY_ORIGIN ?? 'http://localhost:8080';

const nextConfig: NextConfig = {
  // Same URLs as WordPress: /ru/home/
  trailingSlash: true,
  // Self-contained server for the Docker image (see Dockerfile).
  output: 'standalone',
  // Content read from disk at render time (pages, posts, lists, projects) must ship with the server.
  outputFileTracingIncludes: { '/*': ['./src/content/**/*.json'] },
  // Never part of the server build: what the admin panel stores, and local secrets.
  outputFileTracingExcludes: { '/*': ['./cms-content/**', './cms-media/**', './cms-private/**', './.env*'] },
  // The proxy buffers request bodies; past its default 10 MB, uploads to the media library would be cut off.
  experimental: { proxyClientMaxBodySize: '25mb' },
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      // Anything without a migrated route or a file in public/ is served by WordPress.
      // The trailing slash must reach WordPress: without it, WordPress redirects to its canonical URL
      // on its own origin, taking the visitor away from this site.
      // LEGACY_ORIGIN=none: no WordPress behind; src/proxy.ts serves the 404 page for unknown addresses.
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

# The slc.kg site. No WordPress needed; the old site's images are in the /data volume (see DEPLOY.md).
# Build:  docker build -t slc-frontend .
# Run:    docker run -p 3000:3000 --env-file slc.env -v slc-cms:/data slc-frontend

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# "none": no WordPress behind. An address would be compiled into the build (rewrites).
ARG LEGACY_ORIGIN=none
ENV LEGACY_ORIGIN=${LEGACY_ORIGIN}
# Public address for canonical/OG tags and share links.
ARG NEXT_PUBLIC_SITE_URL=https://slc.kg
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
RUN npm run build

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# src/proxy.ts reads it at run time too.
ARG LEGACY_ORIGIN=none
ENV LEGACY_ORIGIN=${LEGACY_ORIGIN}
# A volume: what the admin panel writes (published content, library images, documents sent with applications)
# and the old site's images and documents (uploads).
ENV UPLOADS_DIR=/data/uploads CMS_CONTENT_DIR=/data/content CMS_MEDIA_DIR=/data/media CMS_PRIVATE_DIR=/data/private/applications
RUN addgroup -S app && adduser -S app -G app && mkdir -p /data && chown app:app /data
VOLUME /data
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
USER app
EXPOSE 3000
CMD ["node", "server.js"]

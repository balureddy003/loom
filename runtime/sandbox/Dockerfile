# syntax=docker/dockerfile:1
# Loom container profile: a whole-harness boundary for unattended and CI runs. This is a profile, not an enforcement product.
FROM node:22-bookworm-slim

ARG CLAUDE_CODE_VERSION=2.1.332
ENV DEBIAN_FRONTEND=noninteractive
ENV npm_config_update_notifier=false

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates git \
  && rm -rf /var/lib/apt/lists/*

# Claude Code is the headless agent. Its own licence and sandbox-runtime dependency apply; Loom does not vendor them.
RUN npm install -g @anthropic-ai/claude-code@${CLAUDE_CODE_VERSION} \
  && npm cache clean --force

# The Node image already has UID/GID 1000 as `node`; rename it to `loom` instead of colliding with it.
RUN groupmod --new-name loom node \
  && usermod --login loom --home /home/loom --move-home --shell /bin/bash node \
  && mkdir -p /workspace \
  && chown loom:loom /workspace

WORKDIR /opt/loom
# Install only the runtime workspace from the repository lockfile. The workspace itself is mounted, never baked in.
COPY package.json package-lock.json ./
COPY runtime/package.json runtime/package.json
RUN npm ci --omit=dev --workspace runtime \
  && npm cache clean --force
COPY runtime ./runtime

USER loom
ENV HOME=/home/loom
ENV LOOM_CONTAINER=1
WORKDIR /workspace
ENTRYPOINT ["node", "/opt/loom/runtime/bin/loom.mjs"]

FROM rust:1.91-bookworm AS chatxdk
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv python3-dev git && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /tmp/m && /tmp/m/bin/pip install --no-cache-dir maturin
RUN git clone --depth 1 --branch 0.3.7 https://github.com/juicebox-systems/juicebox-sdk /build/juicebox-sdk
COPY vendor/chatXdk /build/chatXdk
WORKDIR /build/chatXdk/crates/pyo3
RUN /tmp/m/bin/maturin build --release --out /wheels

FROM debian:bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip git tini procps xvfb xauth fonts-liberation fonts-noto-color-emoji && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://bun.sh/install | bash && ln -s /root/.bun/bin/bun /usr/local/bin/bun
RUN curl -LsSf https://astral.sh/uv/install.sh | sh && ln -s /root/.local/bin/uv /usr/local/bin/uv
WORKDIR /app
COPY . /app/
RUN bun install --ignore-scripts
RUN uv venv --python 3.12 /app/.venv \
 && uv pip install --python /app/.venv --overrides vendor/pythonOverrides.txt -r vendor/twikit/requirements.txt ./vendor/fbk ./vendor/endcord ./vendor/openLinkedinApi "./vendor/instagrapi[curl]" \
 && /app/.venv/bin/python -c "from instagrapi import Client; Client().set_retry_config(private_transport='curl', public_transport='curl', public_request_retries_count=0)"
COPY --from=chatxdk /wheels /wheels
RUN uv pip install --python /app/.venv /wheels/*.whl && /app/.venv/bin/python -c "import chat_xdk"
RUN uv pip install --python /app/.venv "camoufox[geoip]==0.5.8" "playwright==1.60.0" \
 && /app/.venv/bin/python -m playwright install-deps firefox \
 && rm -rf /var/lib/apt/lists/* \
 && /app/.venv/bin/python python/browser/camoufoxSource.py fetch \
 && /app/.venv/bin/python -c "import camoufox.pkgman as p; p.camoufox_path()"
RUN chmod 755 /app/docker/hostedWorkspace/boot.sh /app/docker/hostedWorkspace/heartbeat.sh
ENV LOG_HOME=/data/logHome LOG_ACCOUNTS=local LOG_PYTHON=/app/.venv/bin/python LOG_BROWSER_WINDOW=visible DISPLAY=:99 BUN_INSTALL=/data/.bun LOG_TRACK=nightly LOG_UPDATE_EVERY_SECONDS=600
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/app/docker/hostedWorkspace/boot.sh"]

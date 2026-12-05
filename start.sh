#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ ! -x .venv/bin/python ]; then
  if command -v uv >/dev/null 2>&1; then
    uv venv --python 3.12 .venv
    uv pip install --python .venv/bin/python -r backend/requirements.lock
  else
    python3.12 -m venv .venv
    .venv/bin/python -m pip install -r backend/requirements.lock
  fi
fi
if [ ! -d frontend/node_modules ]; then
  (cd frontend && npm ci --no-audit --no-fund)
fi
(cd frontend && npm run build)
.venv/bin/python -m backend.manage seed
printf '\nIFBA: http://127.0.0.1:8000\nPress Ctrl+C to stop. Saved data remains in data/.\n\n'
exec .venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000

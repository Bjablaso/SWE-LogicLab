#!/usr/bin/env bash
# Campus Connect (Logic Lab) - install everything needed to run and test the system.
# Usage, from the repository root:   bash setup.sh
# Safe to run again. It never touches Supabase or any .env file.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/backend"
APP="$ROOT/freontend/ConnectU"

say()  { printf '\n==> %s\n' "$1"; }
fail() { printf '\nERROR: %s\n' "$1" >&2; exit 1; }

say "Checking tools"
PY=""
for candidate in python3.12 python3.11 python3.10 python3; do
  if command -v "$candidate" >/dev/null 2>&1 && \
     "$candidate" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)'; then
    PY="$candidate"; break
  fi
done
[ -n "$PY" ] || fail "Python 3.10 or newer is required (macOS: brew install python@3.12)."
command -v node >/dev/null 2>&1 || fail "Node.js 18 or newer is required (macOS: brew install node)."
node -e 'process.exit(parseInt(process.versions.node) >= 18 ? 0 : 1)' || fail "Node.js 18 or newer is required."
command -v npm >/dev/null 2>&1 || fail "npm is required (it comes with Node.js)."
echo "Python: $($PY --version)   Node: $(node -v)   npm: $(npm -v)"

say "Backend: virtual environment and Python packages"
if [ ! -d "$BACKEND/.venv" ]; then
  "$PY" -m venv "$BACKEND/.venv"
fi
# shellcheck disable=SC1091
source "$BACKEND/.venv/bin/activate"
python -m pip install --upgrade pip >/dev/null
pip install -r "$BACKEND/requirements.txt" -r "$BACKEND/requirements-dev.txt"
deactivate

say "App: npm packages"
(cd "$APP" && npm install)

say "Test database (Docker, port 5433)"
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  if docker ps -a --format '{{.Names}}' | grep -qx cc-test-db; then
    docker start cc-test-db >/dev/null
  else
    docker run -d --name cc-test-db -p 5433:5432 \
      -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test \
      -e POSTGRES_DB=campus_connect_test postgres:16 >/dev/null
  fi
  echo "cc-test-db is running."
else
  echo "Docker is not running, so the test database was skipped."
  echo "Install Docker Desktop and run 'bash setup.sh' again to run the tests."
fi

echo "NOTE: put the real values in backend/.env and freontend/ConnectU/.env before starting (see ReadMe.md, step 3)."

cat <<'NEXT'

Done. Next steps:
  Backend:  cd backend && source .venv/bin/activate && uvicorn app.main:app --reload --host 0.0.0.0
            API docs: http://localhost:8000/docs
  App:      cd freontend/ConnectU && npx expo start      (w = web browser, QR code = Expo Go)
  Tests:    cd backend && source .venv/bin/activate && pytest -v
            cd freontend/ConnectU && EXPO_PUBLIC_API_URL=http://localhost:8000 npx jest --watchAll=false
NEXT

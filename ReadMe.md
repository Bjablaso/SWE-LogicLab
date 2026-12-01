# Campus Connect (LogicLab)

Campus Connect helps Towson University students find campus events that match their interests. Students sign up with their `@students.towson.edu` email, pick their interests, and get a feed of upcoming Towson events with AI-picked recommendations and a short reason for each. They can search, filter and sort events, save events, and RSVP.

COSC 612 Software Engineering I, Fall 2026.

- **Live app:** https://swe-logiclab.onrender.com (sign up with a `@students.towson.edu` address)
- **Live API docs:** https://swe-logiclab-demo.onrender.com/docs
- **Demo video:** https://drive.google.com/drive/u/0/folders/1e3QWF00-zLyrSzSlvV8rYaOS03DH0VQG

> The live site runs on Render's free plan, which sleeps after about 15 idle minutes. The first request after that can take 30 to 60 seconds.

## Team

- Brandon Jablasone (https://github.com/Bjablaso)
- Ankith Rajashekar (https://github.com/ankith860)
- Natalie Piltoyan (https://github.com/natpil)
- Nyeswaty Socree (https://github.com/nsocree)

## System context diagram

![Campus Connect system context diagram](context_diagram.jpg)

## How it works

The app (React Native + Expo, running in a web browser or in Expo Go on a phone) uses Supabase Auth to sign up and log in, and calls the FastAPI backend over HTTPS with JSON for everything else. The backend checks the Supabase login token, stores data in PostgreSQL on Supabase, imports Towson events every hour from the Towson Localist API (`events.towson.edu`), tags them with interests, and asks Google Gemini to pick recommended events for each student. If Gemini is not configured or fails, the backend falls back to ranking events by the student's interest scores, so the feed still works.

## Tech stack

| Part | Technology |
| --- | --- |
| App | React Native 0.88, Expo 58 + Expo Router, TypeScript, NativeWind (Tailwind) |
| Login | Supabase Auth (`@supabase/supabase-js`) |
| Backend | Python 3.12, FastAPI, SQLModel / SQLAlchemy, psycopg 3, APScheduler, PyJWT |
| Database | PostgreSQL (Supabase in production, Docker for tests) |
| AI | Google Gemini via `google-genai` (default model `gemini-3.1-flash-lite`) |
| Tests | pytest + FastAPI TestClient (backend), Jest + jest-expo (app) |
| Hosting | Render (backend web service from `render.yaml`, plus the web app) |

## What is in this repository

| Path | What it is |
| --- | --- |
| `freontend/ConnectU/` | The app (folder name typo is known) |
| `backend/app/` | FastAPI app: routers, services (search, feed, scoring, AI recommender, tagging), hourly Towson import |
| `backend/schema.sql` | Creates every table, the 7 categories and the 25 interests |
| `backend/seed.sql` | Sample data for development and tests only. Never run it on the production database |
| `backend/scripts/` | One-time backfill scripts (`backfill_towson.py`, `tag_events.py`) |
| `backend/tests/` | Backend tests; see also `backend/TESTING.md` |
| `render.yaml` | Render deployment settings for the backend |
| `instructions.md` | The team's git workflow |

---

## Running it locally

### 1. Install the tools

| Tool | Version | Install |
| --- | --- | --- |
| Git | any | https://git-scm.com/downloads (macOS: `xcode-select --install`) |
| Python | 3.12 recommended (3.10+ works) | https://www.python.org/downloads/ (macOS: `brew install python@3.12`) |
| Node.js + npm | LTS | https://nodejs.org/ (macOS: `brew install node`) |
| Docker Desktop | any | https://www.docker.com/products/docker-desktop/ (only for the backend tests) |
| Expo Go (optional) | latest | App Store / Google Play, to run the app on a phone |

### 2. Get the code

```bash
git clone https://github.com/Bjablaso/SWE-LogicLab.git
cd SWE-LogicLab
```

**Quick install (macOS / Linux):** `bash setup.sh` checks your tools, creates `backend/.venv`, installs the Python and npm packages, and starts the Docker test database. It is safe to run again. If you use it, skip the install commands in steps 4 and 5 (`python3.12 -m venv`, `pip install`, `npm install`).

**Quick install (Windows PowerShell):** `powershell -ExecutionPolicy Bypass -File setup.ps1` does the same, and skips `uvloop`, which does not install on Windows.

### 3. Settings (`.env` files)

The backend reads `backend/.env` and the app reads `freontend/ConnectU/.env` (or `.env.local`, which wins if both exist).

> **Secrets:** never commit real values, and never paste them into issues or chat. The repository currently still tracks both `.env` files from earlier development; the team plans to remove them and rotate the database password. **Get the real values from the team** (or use your own Supabase project) and keep your copy local.

**`backend/.env`**

| Variable | Required | What it is |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string (Supabase session pooler, port 5432). Get from the team |
| `SUPABASE_URL` | yes | Supabase project URL, used to check login tokens. Get from the team |
| `GEMINI_API_KEY` | no | Google AI Studio key. Without it, recommendations use interest scores |
| `AI_MODEL` | no | Gemini model, default `gemini-3.1-flash-lite` |
| `AI_TIMEOUT_SECONDS` | no | Gemini timeout, default `10` |
| `PICKS_TTL_HOURS` | no | How long AI picks are cached, default `24` |
| `CORS_ORIGINS` | no | Comma-separated allowed app URLs, default `http://localhost:5173,http://localhost:8081` |
| `SQL_ECHO` | no | `true` logs every SQL query |
| `EVENT_API` | yes | Towson events host: `https://events.towson.edu` |
| `API` | yes | `api` |
| `TOWSONUMBER` | yes | Localist API version: `2` |
| `ACTION` | yes | `events` |
| `DIVIDER` | no | `/` (default) |
| `EVERY_SEVEN_DAYS` | yes | `7` (days ahead the hourly import looks) |
| `EVERY_THIRTY_DAYS` | yes | `30` (days between the 30-day import) |

The Towson values above are public settings, not secrets. The backend will not start if a required one is missing.

**`freontend/ConnectU/.env`**

| Variable | What it is |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Backend URL: `http://localhost:8000` for a local backend, `auto` for "this laptop, port 8000" (useful for a phone on the same Wi-Fi), or `https://swe-logiclab-demo.onrender.com` to use the live backend |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL. Get from the team |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key. Get from the team |

**Using your own Supabase project instead:** create a project at https://supabase.com, run all of `backend/schema.sql` in the SQL Editor, then copy the session pooler connection string (Connect), the project URL and the publishable key (Project Settings → API) into the files above. Do not run `seed.sql` there.

### 4. Start the backend

```bash
cd backend
python3.12 -m venv .venv               # Windows: py -3.12 -m venv .venv
source .venv/bin/activate              # Windows: .venv\Scripts\activate
pip install -r requirements.txt -r requirements-dev.txt
uvicorn app.main:app --reload --host 0.0.0.0
```

**Windows:** `pip install` stops on `uvloop` (a Linux/macOS-only package listed in the requirements; the app does not need it). Install without it from `backend/` in PowerShell:

```powershell
Get-Content requirements.txt, requirements-dev.txt | Select-String -NotMatch '^uvloop' | ForEach-Object { $_.Line } | Set-Content requirements-windows.txt
pip install -r requirements-windows.txt
```

Check http://localhost:8000/health and try the routes at http://localhost:8000/docs.

The Towson import runs every hour on the hour while the backend is running. To load events right away (with the venv active, from `backend/`):

```bash
python -c "from app.scheduler import background_task_daily; background_task_daily(30)"
```

### 5. Start the app

In a second terminal:

```bash
cd freontend/ConnectU
npm install
npx expo start
```

Press **w** to open it in the browser (usually http://localhost:8081), or scan the QR code with Expo Go. On a phone, `localhost` means the phone, so set `EXPO_PUBLIC_API_URL=auto` and keep `--host 0.0.0.0` on the backend.

**Just want to see the app?** Set `EXPO_PUBLIC_API_URL=https://swe-logiclab-demo.onrender.com` and skip step 4, or open the live app link at the top.

**Using it:** sign up with an `@students.towson.edu` email, answer the onboarding questions, and the Discover screen shows "Recommended for you" (with a short reason on each card) and the rest of the upcoming events. Search, filter and sort from the bar at the top, open an event to Save or RSVP, and find them under Saved and Attending.

---

## Running the tests

### Backend (pytest + Docker test database on port 5433)

The tests drop and rebuild every table from `schema.sql` and `seed.sql` on each run, so they use a **local Docker database, never Supabase**. `tests/conftest.py` refuses to run if the database URL contains `supabase`.

Create the test database once (Docker Desktop must be running):

```bash
docker run -d --name cc-test-db -p 5433:5432 \
  -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test \
  -e POSTGRES_DB=campus_connect_test postgres:16
```

On Windows PowerShell, put it on one line:

```powershell
docker run -d --name cc-test-db -p 5433:5432 -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=campus_connect_test postgres:16
```

After a restart, just run `docker start cc-test-db`. Then:

```bash
cd backend
source .venv/bin/activate              # Windows: .venv\Scripts\activate
pytest -v
```

The tests connect to `postgresql://test:test@localhost:5433/campus_connect_test` by default; set `TEST_DATABASE_URL` to use a different one. More detail is in `backend/TESTING.md`.

### App (Jest)

```bash
cd freontend/ConnectU
EXPO_PUBLIC_API_URL=http://localhost:8000 npx jest --watchAll=false
```

On Windows PowerShell:

```powershell
$env:EXPO_PUBLIC_API_URL="http://localhost:8000"; npx jest --watchAll=false
```

`EXPO_PUBLIC_API_URL` must be set in the shell (any value works; no server is called).

---

## Deploying the backend on Render

1. On Render, choose **New → Blueprint** and pick this repository. It reads `render.yaml`: root `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/health`.
2. In the service's **Environment** page, add every `backend/.env` variable from step 3 (at least `DATABASE_URL`, `SUPABASE_URL`, the Towson settings and `GEMINI_API_KEY`). Set `CORS_ORIGINS` to the web app's URL, for example `https://swe-logiclab.onrender.com`. Set all of them in Render: any variable left unset falls back to the value in the tracked `backend/.env`.
3. After each deploy, open `/health` and `/docs` on the service URL.
4. Point the app at it with `EXPO_PUBLIC_API_URL=<service URL>`.

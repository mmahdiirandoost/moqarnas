# moqarnas

A full-stack renovation platform like Block Renovation — with an AI Design Studio powered by OpenAI, milestone-based Stripe payments, contractor bidding, and design compatibility scoring.

---

## Architecture

```
Browser :80
    │
    ▼
┌─────────────────────────────────┐
│   nginx  (reverse proxy)        │
│  /api/* ──► backend:8000        │
│  /      ──► frontend:80         │
└─────────┬───────────────────────┘
          │
   ┌──────┴──────┐     ┌──────────────┐
   │  Django     │     │  React       │
   │  Gunicorn   │     │  Nginx SPA   │
   │  :8000      │     │  :80         │
   └──────┬──────┘     └──────────────┘
          │
   ┌──────▼──────┐
   │ PostgreSQL  │
   │   :5432     │
   └─────────────┘
```

## Services

| Compose service | Image | Role |
|-----------|-------|------|
| `db_service` | postgres:16-alpine | Primary database |
| `backend` | python:3.13-slim-bookworm (multi-stage) | Django + Gunicorn |
| `front` | node:24-alpine → nginx:stable-alpine | React SPA built with Vite |
| `nginx` | nginx:stable | Reverse proxy + rate limiting |

---

## Quick start with Docker

### Prerequisites
- Docker 24+  and  Docker Compose v2

### 1. Configure environment
```bash
cp .env.example .env
# Then open .env and fill in:
#   OPENAI_API_KEY   — from https://platform.openai.com/api-keys
#   STRIPE_SECRET_KEY   — from dashboard.stripe.com
#   STRIPE_PUBLISHABLE_KEY
#   DB_PASSWORD         — any strong password
#   SECRET_KEY          — any long random string
```

### 2. Start everything
```bash
bash scripts/start.sh
```

The script builds images, starts all 4 containers, runs migrations, and creates a default admin.

### 3. Open the platform

| URL | What |
|-----|------|
| http://localhost | React frontend |
| http://localhost/admin | Django admin |
| http://localhost/api | REST API |

**Default admin login:** `admin@renovationplatform.com` / `admin123`

---

## Docker commands

```bash
# Build and start
docker compose up -d --build

# View logs
docker compose logs -f backend
docker compose logs -f nginx

# Django management
docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py makemigrations
docker compose exec backend python manage.py createsuperuser

# DB shell
docker compose exec db_service psql -U postgres -d renovation_db

# Stop
docker compose down

# Stop and wipe all data
docker compose down -v
```

---

## Development mode (hot-reload)

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up
```

| URL | What |
|-----|------|
| http://localhost:3000 | React dev server (hot-reload) |
| http://localhost:8000 | Django runserver (direct) |

---

## Local demo data

On a development instance with `DEBUG=True`, provide two distinct passwords
of at least 14 characters as `DEMO_PASSWORD` and `DEMO_ADMIN_PASSWORD`, then run:

```bash
docker compose build backend
docker compose up -d --wait
docker compose exec -e DEMO_PASSWORD -e DEMO_ADMIN_PASSWORD backend python manage.py seed_demo
```

Sign in with `client`, `client2`, `designer`, `contractor`, `contractor2`, or
`admin` at `renovate-demo.example`. The client account has an active renovation,
a project accepting bids, and a completed project. It also has saved AI concepts,
a floor plan, interior and exterior 3D designs, and a proposal. The second client
has a separate draft project for testing account isolation.

The command preserves existing demo records on repeat runs. It adds fictional
payment history and saved AI outputs using the database directly.

## Project structure

```
renovation-platform/
├── docker-compose.yml         # Production stack
├── docker-compose.dev.yml     # Dev overrides
├── .env.example
├── .gitignore
├── nginx/
│   ├── Dockerfile
│   └── nginx.conf             # Reverse proxy config
├── backend/
│   ├── Dockerfile             # Multi-stage Python build
│   ├── requirements.txt
│   └── apps/
│       ├── users/             # JWT auth, roles
│       ├── projects/          # Projects, milestones, change orders
│       ├── designs/           # Design packages, materials
│       ├── contractors/       # Profiles, bids, reviews
│       ├── payments/          # Stripe escrow
│       └── ai_design/         # OpenAI API integration
├── frontend/
│   ├── Dockerfile             # Multi-stage Node -> Nginx build
│   ├── nginx-spa.conf         # SPA fallback
│   └── src/
│       ├── App.jsx
│       ├── services/api.js
│       ├── store/authStore.js
│       ├── components/
│       └── pages/
└── scripts/
    ├── start.sh               # One-command bootstrap
    ├── reset.sh               # Wipe + restart
    └── init-db.sql            # PostgreSQL init
```

---

## Key API endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register/` | Register user |
| POST | `/api/auth/login/` | Login → JWT |
| GET/POST | `/api/projects/` | Projects |
| POST | `/api/ai/generate/` | **AI design from text** |
| GET | `/api/ai/history/` | Past AI designs |
| POST | `/api/payments/create-intent/` | Stripe payment |
| POST | `/api/payments/milestones/<id>/release/` | Release escrow |

---

## User roles

| Role | Can do |
|------|--------|
| `client` | Create projects, approve designs, release payments |
| `designer` | Create design packages, compatibility checks |
| `contractor` | Submit bids, update milestones |
| `admin` | Full access + Django admin |

---

## AI Design Studio

Client types a free-text idea → OpenAI generates:
- Full design concept + style name
- Color scheme with hex codes
- Materials list with cost estimates
- Shopping list (essential/recommended/optional)
- Project phases & timeline
- Contractor brief
- Image generation prompt for DALL-E / Midjourney

---

## Production checklist

- [ ] `DEBUG=False` in `.env`
- [ ] Strong `SECRET_KEY` and `DB_PASSWORD`
- [ ] Real Stripe keys (not test)
- [ ] HTTPS — add SSL cert and update `nginx.conf`
- [ ] Remove `ports: 5432:5432` from db service
- [ ] Configure Stripe webhook to `https://yourdomain.com/api/payments/webhook/`
- [ ] Switch email backend from console to SMTP

---

## 3D Room Designer

The room designer lets clients build a live 3D layout of their space by selecting furniture items from a catalogue, placing them on the floor plan, and then generating a photorealistic AI render prompt.

### How it works

```
1. Client opens /room-designer
2. Sets room dimensions + wall/floor colours in Settings panel
3. Browses the furniture catalogue (25 items seeded, filterable by category)
4. Clicks an item → clicks the 3D floor to place it
5. Rotates or removes items from the "Room" panel
6. Clicks "Generate AI render prompt"
7. OpenAI analyses the full layout and returns:
   - Photorealistic image generation prompt (copy → DALL-E / Midjourney)
   - Design compatibility score (0–100)
   - Room description for the client
   - Suggestions for missing items
   - Estimated furniture cost range
```

### API endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/room3d/furniture/` | List furniture catalogue |
| GET | `/api/room3d/furniture/categories/` | Category list with counts |
| GET/POST | `/api/room3d/designs/` | List / create room designs |
| GET/PATCH | `/api/room3d/designs/<id>/` | Get / update design |
| POST | `/api/room3d/designs/<id>/items/` | Place furniture item |
| POST | `/api/room3d/designs/<id>/save-layout/` | Bulk-save room state |
| POST | `/api/room3d/designs/<id>/generate-prompt/` | **OpenAI AI prompt** |
| PATCH | `/api/room3d/items/<id>/` | Update item position/rotation |
| DELETE | `/api/room3d/items/<id>/remove/` | Remove item from room |
| POST | `/api/room3d/seed/` | Seed furniture catalogue (admin) |

### Furniture catalogue

25 items across 13 categories are seeded automatically on startup:
Sofa, Chair, Bed, Table, Storage, Lighting, Rug, Plant, Bathtub, Shower, Sink, Kitchen Unit, Appliance

Each item has: name, category, style, color, material, dimensions (W×D×H cm), Three.js geometry type, color hex, and price estimate.

### Adding furniture via Django admin

Go to `http://localhost/admin/room3d/furnitureitem/` and add items.
Key fields:
- `geometry_type`: `box` | `cylinder` | `sphere` | `plane`
- `color_hex`: hex color for the Three.js mesh (e.g. `#8B7355`)
- `width_cm`, `depth_cm`, `height_cm`: used for correct 3D scaling

### Three.js rendering

The frontend uses **Three.js r165** (loaded via npm, not CDN):
- WebGL renderer with shadow maps
- OrbitControls for rotate / pan / zoom
- Each furniture item rendered as a Lambert-shaded mesh
- Room built from PlaneGeometry (floor) + PlaneGeometry walls
- Raycasting on the floor plane for click-to-place
- Rotate button applies π/4 radian increments around Y axis

### Image generation (after getting the AI prompt)

The platform generates a detailed prompt — paste it into:
- **DALL-E 3** via OpenAI Playground or API
- **Midjourney** — paste in Discord with `/imagine`
- **Stable Diffusion** — use with an interior design model
- **Adobe Firefly** or **Ideogram**

---

## Floor Plan Design — 2-step AI flow

**Step 1 — Upload & analyze.** The user uploads a picture of their current plan (PNG/JPG/WebP, ≤10 MB).
The backend resizes it and sends it to the OpenAI Responses API with image input, which returns rooms, doors, windows,
dimensions, weak points and fixed elements. The plan is redrawn as a clean SVG so the user can check
that it was read correctly (or press *Re-analyze*).

**Step 2 — Describe & generate.** The user describes the layout they want (style, must-haves, budget,
"keep structure" toggle). OpenAI designs a new layout from the analysis. The result shows
before/after plans, furniture, a list of changes, circulation notes, structural notes and a rough cost —
downloadable as SVG or PNG. A server-side validator flags overlapping or out-of-bounds rooms.

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET/POST | `/api/ai/floor-plans/` | List / **Step 1**: multipart `image`, `name?` |
| GET/DELETE | `/api/ai/floor-plans/<id>/` | Open / delete |
| POST | `/api/ai/floor-plans/<id>/analyze/` | Re-run Step 1 |
| POST | `/api/ai/floor-plans/<id>/generate/` | **Step 2**: `description`, `style?`, `must_haves?`, `budget_range?`, `keep_structure?` |

Set `OPENAI_API_KEY` in the root `.env`. The backend uses the OpenAI Responses API and defaults to `gpt-4.1-mini`. If you set `OPENAI_MODEL`, choose a model that supports image input and JSON mode. Apply environment changes with `docker compose up -d --force-recreate backend nginx`.
With Node.js 24, run the frontend tests with `cd frontend && npm ci && CI=true npm test -- --watchAll=false`.

---

## Public home page

`/` is a public landing page (product introduction, feature overview, floor-plan before/after example,
how it works, who it is for) with **Sign in** and **Get started** links. Logged-in users see
**Open dashboard** instead. Unauthenticated visits to protected pages are redirected to `/login`.

Frontend checks: `cd frontend && CI=true npm test -- --watchAll=false`
(includes a smoke test that renders every public route and fails if any page throws).

---

## URLs, ports and the nginx rules

| URL | What |
|-----|------|
| `http://localhost` | **Use this one.** nginx → React app + API + admin on a single origin |
| `http://localhost:3000` | React app served directly (no nginx); it calls the API on `:8000` |
| `http://localhost:8000` | Django directly |
| `http://localhost/healthz` | nginx health check |

nginx routing (`nginx/nginx.conf`):

| Path | Goes to |
|------|---------|
| `/api/…`, `/admin/…` | Django |
| `/django-static/…` | Django static files (admin CSS/JS) |
| `/media/…` | uploaded files |
| everything else, **including `/static/js` and `/static/css`** | React app |

**Why Django uses `STATIC_URL = '/django-static/'`:** Create React App puts its JS and CSS under `/static/`.
If nginx sends `/static/` to Django, the bundles 404 and the page is blank (white) on port 80 while port 3000 still works.

The frontend picks its API address by itself: same-origin `/api` through nginx or a real domain, `http://<host>:8000/api`
when opened on port 3000. Set `REACT_APP_API_URL` only to override that (it is baked in at build time).

After pulling this update, rebuild so the new static path and API logic are used:

```bash
docker compose down
docker compose build --no-cache
docker compose up -d
```

## 3D Exterior Designer (React Three Fiber + Drei)

Open **Dashboard → 3D Design Studio → Exterior**, or go to `/exterior-designer`.

- Parametric house: width, depth, floors, roof (gable / hip / shed / flat), garage, porch, chimney, windows, fence, and six style presets.
- **Click any part of the 3D house** (or pick it from the Surfaces list) and assign a material from the catalogue: 14 surfaces (walls, roof, foundation, trim, door, glass, garage door, porch, columns, chimney, driveway, path, ground, fence) and about 45 materials. Colours can be tinted.
- Procedural seamless textures sized in real-world metres, sun / time-of-day slider, camera views (corner, front, back, top), PNG export.
- **Estimate** tab: surface areas × price per m².
- Save / load / delete designs (thumbnail stored with each).

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/api/room3d/exterior/` | List / create exterior designs |
| GET/PUT/DELETE | `/api/room3d/exterior/<id>/` | Read / update / delete |

Apply the new migration with `python manage.py migrate` (the Docker backend does this on start). Dependencies: `three`, `@react-three/fiber`, `@react-three/drei` (exact versions pinned in `frontend/package.json`).

## 3D Interior Designer, floor plan, selections & proposals (Houzz Pro–style)

Open **3D Designer** (`/room-designer`). Each interior or exterior design has five workspaces along the top:

- **3D design**: rooms (living, bedroom, kitchen, bathroom, dining, office, kids, hallway, utility) with sizes, doors and windows, priced finishes for every surface, and priced furniture you can drag, rotate and re-colour. You can add an optional photo of the real room (reference overlay, colour sampling, or AI reading). Switch between **This room** and **Whole home**.
- **Floor plan** (interior): drag rooms and they snap wall to wall; resize them from the corner; **Connect rooms** puts a door in the wall two rooms share, which also appears in 3D and is counted in the estimate. Shared walls get no windows.
- **Selections**: every finish, furniture item, custom item and labour line with quantity, unit price (editable, so you can enter your supplier's price), status (proposed / approved / declined / ordered / installed), note and an include toggle. The estimated design price updates as you go.
- **Mood board**: palette, inspiration images, materials and furniture in use, room photos and notes.
- **Estimate & proposal**: markup, contingency, tax, discount, labour lines, client details and terms, with a live proposal, Print / PDF and CSV. **Create client link** gives the client a public page (`/proposal/<token>`, no login) where they approve or decline by typing their name. The designer sees the answer, and is warned if the total changed after the client signed.

AI:
- **AI Design Studio → Design it in 3D with AI** (interior or exterior): OpenAI designs the rooms or the house using only catalogue items, so everything is priced. The result opens as an editable 3D design with its floor plan already connected.
- **Floor Plan Design → Open in 3D designer**: an analysed or newly generated plan becomes a connected 3D home.

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST, GET/PUT/PATCH/DELETE | `/api/room3d/interior/`, `/api/room3d/interior/<id>/` | Interior designs (rooms, connections, prices, board) |
| POST / DELETE | `/api/room3d/interior/<id>/share/`, `/api/room3d/exterior/<id>/share/` | Create / rotate / revoke the client link (`reset_approval` asks again) |
| GET, POST | `/api/room3d/proposal/<token>/`, `.../respond/` | Public proposal and the client's answer (no login, rate-limited) |
| POST | `/api/room3d/interior/analyze-photo/` | Optional AI reading of a room photo |
| POST | `/api/room3d/ai-design/` | AI → 3D design from a brief and the catalogue |

Also in the interior designer (from the benchmark in [docs/interior-design-benchmark.md](docs/interior-design-benchmark.md)):
- **Undo / redo**: Ctrl/⌘ Z and Ctrl/⌘ Shift Z, or the arrows in the top bar.
- **Design review** (Review tab): automatic checks for blocked doors and windows, overlapping pieces, walking space in front of beds, wardrobes, kitchen units and sanitaryware, the kitchen work triangle, unreachable rooms and missing essentials. Click an issue to select the piece.
- **Furniture on the floor plan**: drawn to scale and draggable, with dimension lines for the selected room.
- **Client budget** in Selections, with an over/under bar.
- **Walk-in** view: walk with W A S D or the arrow keys.
- **Add view**: saves the current 3D view to the mood board and the proposal.
- **Save as option**: saves a copy so the client can compare A and B.

Exterior designer additions (from [docs/exterior-design-benchmark.md](docs/exterior-design-benchmark.md)):
- **Takeoff** tab: each surface priced on its order quantity, meaning the area plus a waste factor for that material, plus roofing and siding in squares. It also lists gutters, downspouts, ridge/hip cap, drip edge, underlayment and house wrap, measured from the 3D roof.
- **Options** tab: **Good / Better / Best** packages (cheapest or premium material in each family, only roofing that suits the pitch). Apply one with a click. The proposal shows all three to the client.
- **Review** tab: roofing versus roof pitch, membranes and green roofs on steep roofs, walls with no overhang, low trim contrast, too many materials.
- **Keep existing** per surface: it stays as it is and drops out of the estimate.
- **House photo** (optional, House tab): overlay it on the 3D view, or let AI read the floors, roof, garage, porch, windows and materials (`POST /api/room3d/exterior/analyze-photo/`).
- **Front faces** N/E/S/W: the sun and shadows follow the real orientation.

Run `python manage.py migrate` for migration `0005` (exterior photo).

AI features need `OPENAI_API_KEY`; without it everything else still works. Run `python manage.py migrate` for migrations `0003` and `0004`.

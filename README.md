# ESTATE 3D

Demo platforma za nekretnine u Bosni i Hercegovini sa interaktivnim 3D pregledima, katalogom, upitima/ogledima, kontrolnom tabelom za vlasnike/agencije i administracijom.

## Stack

- Backend: FastAPI, SQLAlchemy, SQLite (dev), Pydantic
- Frontend: React 19 + TypeScript + Vite, Tailwind CSS, TanStack Query, MapLibre GL, React Three Fiber
- 3D: generisani GLB modeli u `backend/seed_assets/models` (studio, 2-soban, 3-soban) sa metapodacima soba, kamera i plana

## Pokretanje

Backend (port 8000):

```bash
cd backend
python3 -m pip install -r requirements.txt
python3 -m app.seed --reset
python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend (port 5173):

```bash
cd frontend
npm install
npm run dev
```

Otvorite `http://localhost:5173`. Ako backend nije na `localhost:8000`, postavite `VITE_API_URL` pre nego što pokrenete `npm run dev`/`npm run build`.

Administrativna konzola je dostupna pod `/uprava` samo za korisnike sa ulogom `admin`.

## Demo pristupi

Demo racuni se kreiraju pri pokretanju seed skripte (backend/app/seed.py). Lozinke se ne objavljuju; koristite vlastite vrijednosti za lokalni razvoj.

Sva oglasna mjesta su fictivna i označena kao demo.

## Testovi

Backend:

```bash
cd backend
python3 -m pytest -q
```

Frontend build:

```bash
cd frontend
npm run build
```

3D modeli (ponovna generacija):

```bash
node scripts/generate_models.mjs
python3 -m app.seed --reset
```

## Napomene

- `backend/app/seed.py` sadrži 40 demo oglasa; uključeni su luxury i novi razvoj oglasi sa 3D modelima i planovima.
- EUR konverzija je odvojena od BAM cijene; kurac se mijenja u administraciji (`eur_per_bam`).
- Mapa koristi `map_style_url` iz `/meta/config` (podrazom demotiles); u produkciji postavite vlastiti stil/token.
- Upload 3D modela prima GLB/GLTF i opcioni JSON metadata (`rooms`, `cameras`, `floorPlan`). Ako metadata nije dostupna, plan i sobe se ne prikazuju.
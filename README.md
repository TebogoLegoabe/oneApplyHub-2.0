# 🏠 oneApplyHub

oneApplyHub is a student accommodation platform for matric learners and university students. Students can discover verified accommodation, read reviews, apply for accommodation, and track application status. Admins can manage properties, users, reviews, and applications.

## ✨ Features

### Property discovery

- Browse 62 verified residences in and around Braamfontein, Parktown, Auckland Park and Doornfontein
- Filter by price, location, property type, university, NSFAS accreditation
- Sort by nearest, price, rating or name
- See ratings and reviews from students

### Maps and distance to campus (OpenStreetMap)

- One "Find a res" page: a list by default, with a **Map** toggle that opens a compact map beside the list (full screen on phones). `?view=map` links straight to it.
- Markers for all seven Wits and UJ campuses plus five colleges: IIE Rosebank College, Boston City Campus, CityVarsity and Damelin in Braamfontein, and Central Johannesburg TVET College (Parktown)
- "How far is it?" on every residence: straight-line distance plus walking, cycling and driving estimates to each campus or college, grouped as Wits / UJ / Colleges / All
- Exact walking route drawn on the map on request (OSRM), and turn-by-turn directions on openstreetmap.org
- Search by campus or college ("Distance from Wits Main") with a radius filter (within 1, 2, 3, 5, 10 km), or by the student's own location ("Near me" — kept in the browser, never put in the URL)
- Nearby residences on each listing
- Admins pin or correct a residence's location with a map picker and address search

Walking estimates use a detour factor of 1.4× the straight line at 4.5 km/h, calibrated against real OpenStreetMap walking routes from residences to campus. Pins geocoded to a street (not a building) are labelled as approximate.

### Student reviews

- Verified student reviews
- Ratings for value, location, safety, cleanliness, management, and facilities
- Helpful votes with server side duplicate prevention
- Anonymous review option
- Admin moderation before public display
- Each residence shows a rating summary (score, star spread, category scores) with its reviews sorted and paged

### Authentication and security

- JWT based authentication
- Email verification with one time codes
- Google sign in for users who already registered first
- MFA with authenticator apps and backup codes
- Forgot password and reset password flow
- Rate limiting on sensitive auth endpoints

### Applications

- Guided student accommodation application form
- Unique application reference number
- Status workflow: `pending`, `under_review`, `approved`, `rejected`
- Students can view their own application status
- Documents can be uploaded later while an application is pending

### Student dashboard

- Next steps with a progress bar: verify your email, complete your profile, apply for accommodation, turn on two-factor sign-in, review a residence
- Your application at a glance, with the status from each residence you chose
- Residences near your campus or college, closest first with walking times. The choice is remembered on the device
- Closing soon: bursaries and programmes you can still apply for, soonest deadline first

### Opportunities Hub

- Bursaries, internships and graduate programmes, each linking to the provider's own page
- Open listings first, then ones with no fixed date, then closed ones, which stay listed so students know when to come back. A listing is still open on its deadline day
- Search, filters, sort and the current page are kept in the URL, so a view can be shared or bookmarked. 10 listings a page

### Admin roles

- Super admin: `info@oneapplyhub.co.za`
- Super admin can manage all users, properties, reviews, applications, and managing-admin assignments
- Managing admins can manage only assigned properties and the students/applications linked to those properties
- Admin lists (properties, reviews, users, applications) load 25 rows a page, with totals counted on the server. Properties also has search plus **Missing a map pin** and **Approximate pin** filters. Reviews waiting for approval are listed first, in full (every score, pros and cons), with status filters and search

## 🛠️ Tech stack

### Frontend

- React 19
- React Router 7
- Axios
- Recharts
- Lucide React
- Tailwind CSS
- Context API
- Leaflet + React Leaflet + Leaflet.markercluster (OpenStreetMap)
- Playwright + axe-core (end-to-end and accessibility tests)

### Backend

- Flask
- Flask SQLAlchemy
- Flask Migrate
- Flask JWT Extended
- Flask Limiter
- Flask Mail
- PostgreSQL
- Gunicorn

## 📁 Project structure

```text
oneApplyHub-2.0/
  backend/
    app/
      models/
      routes/
      utils/
    sql/
    .env.example
    create_admin.py
    requirements.txt
    run.py
  frontend/
    src/
    .env.example
    package.json
  docker-compose.yml
  README.md
```

## 🚀 Tested local setup on Windows

These steps use Docker PostgreSQL on host port `15432`. This avoids conflicts with any local Windows PostgreSQL service already using ports `5432` or `5433`.

### 1. Pull latest code

From the project root:

```powershell
git pull
```

### 2. Start PostgreSQL and pgAdmin

From the project root:

```powershell
docker compose down -v
docker compose up -d postgres pgadmin
docker compose ps
```

Expected PostgreSQL status:

```text
oneapplyhub-postgres   Up ... (healthy)   0.0.0.0:15432->5432/tcp
```

`docker compose down -v` deletes only your local Docker database volume. Use it when resetting local dev data is okay.

### 3. Test the database port from Windows

From the project root:

```powershell
cd backend
python -c "import psycopg2; conn=psycopg2.connect(host='127.0.0.1', port=15432, dbname='oneapplyhub_dev', user='oneapplyhub', password='oneapplyhub123'); print('connected')"
```

Expected output:

```text
connected
```

### 4. Create and activate the backend virtual environment

From the `backend` folder:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, run this once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Then activate again:

```powershell
.\venv\Scripts\Activate.ps1
```

Expected prompt:

```text
(venv) PS ...\oneApplyHub-2.0\backend>
```

### 5. Install backend dependencies

```powershell
pip install -r requirements.txt
```

### 6. Create backend `.env`

From the `backend` folder:

```powershell
Copy-Item .env.example .env
notepad .env
```

Generate two secret keys:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
python -c "import secrets; print(secrets.token_hex(32))"
```

Put them into `backend/.env`:

```env
SECRET_KEY=paste_first_generated_key_here
JWT_SECRET_KEY=paste_second_generated_key_here
DATABASE_URL=postgresql://oneapplyhub:oneapplyhub123@127.0.0.1:15432/oneapplyhub_dev
FRONTEND_URL=http://localhost:3000
```

### 7. Create the local super admin

From the `backend` folder:

```powershell
python create_admin.py
```

When asked for email, press Enter to use the default official super admin email:

```text
info@oneapplyhub.co.za
```

Example successful result:

```text
Done
----
Email : info@oneapplyhub.co.za
Role  : Super Admin
Status: verified and active
```

### 8. Start the backend

```powershell
python run.py
```

Backend runs at:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

## 💻 Frontend setup

Open a second terminal from the project root:

```powershell
cd frontend
npm install
```

Create frontend environment file:

```powershell
Copy-Item .env.example .env
notepad .env
```

Make sure this is set in `frontend/.env`:

```env
REACT_APP_API_BASE_URL=http://localhost:5000/api
```

Start the frontend:

```powershell
npm start
```

Frontend runs at:

```text
http://localhost:3000
```

## 🗄️ pgAdmin setup

Open pgAdmin in the browser:

```text
http://localhost:5050
```

Default local pgAdmin login from `docker-compose.yml`:

```text
Email: admin@oneapplyhub.local
Password: oneapplyhub123
```

Register the local PostgreSQL server in pgAdmin:

```text
Right click Servers
Choose Register
Choose Server
```

General tab:

```text
Name: oneApplyHub Local
```

Connection tab when using Docker pgAdmin at `http://localhost:5050`:

```text
Host name/address: postgres
Port: 5432
Maintenance database: oneapplyhub_dev
Username: oneapplyhub
Password: oneapplyhub123
```

Connection tab when using the desktop pgAdmin app on Windows:

```text
Host name/address: 127.0.0.1
Port: 15432
Maintenance database: oneapplyhub_dev
Username: oneapplyhub
Password: oneapplyhub123
```

## 👤 Super admin and managing admins

The official super admin email is:

```text
info@oneapplyhub.co.za
```

Create or promote the super admin locally:

```powershell
cd backend
python create_admin.py
```

After logging in as super admin, go to:

```text
http://localhost:3000/admin/property-admins
```

There you can assign managing admins to properties.

Managing admins can only manage:

- Their assigned properties
- Reviews for those assigned properties
- Applications where students selected one of those assigned properties
- Student/applicant records connected to those visible applications

## 🧪 Useful Docker commands

Check running containers:

```powershell
docker compose ps
```

Stop containers:

```powershell
docker compose down
```

Start containers again:

```powershell
docker compose up -d postgres pgadmin
```

View PostgreSQL logs:

```powershell
docker compose logs -f postgres
```

Reset the local database completely:

```powershell
docker compose down -v
docker compose up -d postgres pgadmin
cd backend
python create_admin.py
```

Only use `docker compose down -v` when you're okay with deleting all local database data.

## 🗺️ Maps: data, configuration and deployment

Property locations live in three columns on `property`: `latitude`, `longitude` and `geo_precision` (`exact` = placed by an admin, `building` = on the residence's own building, `address` = an address point for that street number, `street` = estimated from the street address, so distances are approximate and shown with a "~").

Seed coordinates for the properties in `backend/data/properties.json` were checked one by one in Nov 2026 against each operator's own map links and address pages, OpenStreetMap buildings and house numbers, Anvil Property's building data and UJ's accredited accommodation list. 31 of the 60 pinned residences sit on their building or an exact address point; the other 29 are placed on the right block and side of the street from their house number. New properties can be geocoded with OpenStreetMap Nominatim, then checked the same way:

```powershell
cd backend
python geocode_properties.py --dry-run   # re-run only for new properties; it skips ones that already have coordinates
```

Deploying this update to an existing database:

1. `flask db upgrade` (Railway runs it automatically on deploy) adds the location columns, and data migration `d8e9f0a1b2c3` fills in the pin for every seeded residence that doesn't have one yet. It matches by name, only writes empty pins, and never touches other fields or admin-placed pins. `python backfill_locations.py` does the same job by hand if you ever need it again. Data migration `e9f0a1b2c3d4` then applies the Nov 2026 corrections: it moves every seeded pin to its checked position (admin-placed pins stay), fixes addresses that still hold the old seeded value (Amani House is 49 Jorissen Street, not 40) and renames "South Point - Relytant" to "South Point - Relyant" and "South Point - Epozini House" to "South Point - 46 De Korte". Run it before `seed.py --insert-only`, so the renamed residences aren't added twice.
2. Add the new residences without touching existing ones: `python seed.py --insert-only --dry-run`, then `python seed.py --insert-only`.
3. Pin anything left over in the admin dashboard: **Properties → Location**. Two seeded residences have no published address yet: Campus Central - On Empire and Campus Central - St Andrews.
4. The 29 estimated pins show their distances with a "~". In **Properties**, the **Approximate pin** filter lists them; when you can confirm a building, open **Location** and place the pin on it. B-Hive (address "TBC" on South Point's site) and Wynton Joy (3 Nugget Street, Joubert Park) are the least certain.

Campuses and colleges (names, coordinates, map groups) are defined in `frontend/src/constants/campuses.js`.

### Photos

Campus and city photos come from Wikimedia Commons under Creative Commons licences or the public domain. They are resized to WebP in `frontend/public/images/` and listed in `frontend/src/constants/photos.js` with the photographer, licence and source page. The licences require attribution, so always render a photo with `<PhotoCredit>` (the `PageHeader` `image` prop and `CtaBand` do this for you).

Optional frontend settings (see `frontend/.env.example`):

| Variable | Default | Notes |
| --- | --- | --- |
| `REACT_APP_MAP_TILE_URL` | OpenStreetMap standard tiles | Fine for normal traffic. For heavy commercial use, switch to a commercial OSM tile provider. |
| `REACT_APP_MAP_ATTRIBUTION` | © OpenStreetMap contributors | Must stay visible on the map. |
| `REACT_APP_ROUTING_URL` | FOSSGIS OSRM (`routing.openstreetmap.de/routed-foot`) | Light use only; routes are fetched on click and cached. Empty value hides the button. |

## 🎓 Opportunities Hub data

Bursaries live in `backend/data/bursaries.json`, and internships and graduate programmes in `backend/data/opportunities.json`. Each listing was checked against the provider's official page on 28 November 2026 and links to it, since the provider has the final word on dates and requirements. Deadlines move every year, so check the files again before each application season.

- `deadline` is a date (`YYYY-MM-DD`) for bursaries and an ISO date-time for opportunities. Use `null` when there is no fixed closing date (talent pools, rolling intakes); the site then shows "No fixed deadline".
- Closed listings stay on the site, marked **Closed** and listed last, so students can see a programme exists and when it usually opens.
- For opportunities, `status: "open"` means published. The public API hides anything else.

To update a database that's already running:

```powershell
cd backend
python seed_bursaries.py --dry-run   # preview: adds new titles, updates existing ones matched by title
python seed_bursaries.py
python seed_opportunities.py         # replaces ALL opportunities with the ones in the file
```

The admin dashboard's **Overview → Reseed** button does the same as `seed_opportunities.py`. Both delete every opportunity first, including ones added in the dashboard, so copy any you want to keep into `opportunities.json` before you run them.

## ✅ Testing

Backend unit/API tests (SQLite, no Postgres needed):

```powershell
cd backend
.\venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python -m pytest tests -q
```

Frontend unit and page smoke tests (Jest):

```powershell
cd frontend
npm test -- --watchAll=false
```

End-to-end tests (Playwright) run the real stack: the Flask API on a freshly seeded SQLite database (`backend/e2e_server.py`, never your `.env` database) and a production build of the frontend. Map tiles, routing, geocoding and other external requests are answered locally, so the suite is deterministic and never loads OpenStreetMap's servers.

```powershell
cd frontend
npx playwright install chromium   # first time only
npm run e2e                       # builds the e2e bundle, then runs every test
npm run e2e:test                  # re-run tests without rebuilding
npx playwright show-report e2e-report
```

The suite covers the home page (photos and credits, campus and college explorer), search and filters, distance sorting and radius from campuses and colleges, "Near me", the list/map toggle (pins, clusters, previews), property detail distances and walking routes, the sign-in page, registration with email verification, sign in/out, the student dashboard (next steps, residences near the chosen campus, closing-soon deadlines), the Opportunities Hub and internships page (search, filters and pages kept in the URL, closed listings last), the admin location picker and paged admin tables, admin moderation (publishing a review, deciding an application, reseeding opportunities), two-factor setup and sign-in with an app code or a backup code, content pages, mobile layouts, and automated WCAG 2.1 AA checks with axe-core in light and dark mode.

## 🔐 Secrets and production notes

Do not commit real values for:

```text
DATABASE_URL
SECRET_KEY
JWT_SECRET_KEY
MAIL_PASSWORD
RESEND_API_KEY
BREVO_API_KEY
GOOGLE_CLIENT_SECRET
REDIS_URL
```

Production secrets should live in Railway, Vercel, or the hosting provider environment variable settings.

### Email in production

Registration and password resets send email, and registration is undone if the verification email can't be sent. Railway blocks outbound SMTP (ports 465/587) on its Free, Trial and Hobby plans, so Gmail SMTP fails there. Use an HTTPS email API instead. Set one key in Railway and it is used ahead of SMTP:

- **Resend:** set `RESEND_API_KEY`, verify `oneapplyhub.co.za` under Domains (it gives DNS records to add), and set `MAIL_DEFAULT_SENDER` to `oneApplyHub <noreply@oneapplyhub.co.za>`.
- **Brevo:** set `BREVO_API_KEY` and verify the sender address under Senders. A single verified address works without DNS changes.

If neither key is set, the backend falls back to SMTP (`MAIL_USERNAME`, `MAIL_PASSWORD`), which works locally and on Railway's Pro plan.

If a real secret is accidentally committed, delete it from the file, rotate the secret in the provider dashboard, and assume the old value is compromised.

## 🧯 Troubleshooting

### `docker compose up` says no configuration file provided

You are not in the project root. Run:

```powershell
cd "C:\Users\User\OneDrive\Desktop\oneApplyHub\oneApplyHub-2.0"
docker compose up -d postgres pgadmin
```

### Missing `SECRET_KEY` or `JWT_SECRET_KEY`

Error:

```text
RuntimeError: Missing required environment variables: SECRET_KEY, JWT_SECRET_KEY
```

Fix:

```powershell
cd backend
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_hex(32))"
python -c "import secrets; print(secrets.token_hex(32))"
```

Then add both generated values to `backend/.env`.

### Password authentication failed for user `oneapplyhub`

Error:

```text
psycopg2.OperationalError: FATAL: password authentication failed for user "oneapplyhub"
```

Use the tested local database URL:

```env
DATABASE_URL=postgresql://oneapplyhub:oneapplyhub123@127.0.0.1:15432/oneapplyhub_dev
```

Then reset the local database volume if needed:

```powershell
cd "C:\Users\User\OneDrive\Desktop\oneApplyHub\oneApplyHub-2.0"
docker compose down -v
docker compose up -d postgres pgadmin
```

Test the Windows PostgreSQL port:

```powershell
cd backend
python -c "import psycopg2; conn=psycopg2.connect(host='127.0.0.1', port=15432, dbname='oneapplyhub_dev', user='oneapplyhub', password='oneapplyhub123'); print('connected')"
```

### Port already in use

Windows:

```powershell
netstat -ano | findstr :5432
netstat -ano | findstr :5433
netstat -ano | findstr :15432
```

The project uses host port `15432` for Docker PostgreSQL to avoid common local conflicts.

### Virtual environment not active

Windows PowerShell:

```powershell
cd backend
.\venv\Scripts\Activate.ps1
```

Windows Git Bash:

```bash
cd backend/venv/Scripts
source activate
cd ../..
```

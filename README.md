# PCPartHub

**Setup guide:** [HOW-TO-RUN.txt](HOW-TO-RUN.txt) includes plain-text instructions for Windows, macOS, Linux, Docker and GitHub Pages. This archive contains the complete frontend, backend, database schema, product data, photos and deployment files.

A complete dark-mode PC planning website with a Node.js backend and a persistent SQLite database. It includes 143 real products across eight component categories, 17 source-linked Micro Center bundle advertisements, recorded U.S. price offers, comparisons and a current parts list with JSON import/export.

Product photos appear in the catalog, parts picker, build list, comparisons and bundle cards. Click a photo to enlarge it; the viewer includes zoom controls and a source link. Images are included locally, so GitHub Pages does not depend on retailer image servers. Small thumbnails and lazy loading reduce downloads. A missing photo falls back to the category icon. Shared series images are labeled, with any appearance or capacity differences explained in the viewer.

All **143 parts** were reviewed on **November 23, 2026**. This refresh records **147 dated retailer quotes across 104 models**; **96 models** have a new-condition quote not explicitly reported unavailable. The remaining 47 models retain their dated history or show unverified/unavailable pricing. Inventory and checkout prices still require a retailer check.

Every product card has a shopping link. Download [PRODUCT-LINKS.csv](PRODUCT-LINKS.csv) for all 143 products and links to Amazon, Newegg, Micro Center, Best Buy, B&H, Walmart and Adorama. See [PRICE-SOURCES.md](PRICE-SOURCES.md) for evidence and [BUNDLE-SOURCES.md](BUNDLE-SOURCES.md) for the 17 current ads. Older quotes remain labeled; hidden or unavailable prices are not invented.

## Quick start on Windows

Install Node.js 24 LTS, then open a new PowerShell window in the folder that contains `package.json`. On the project computer, the commands are:

```powershell
Set-Location -LiteralPath "D:\Pc build db pitch\PCPartHub-2.6.0"
node --version
node server/index.js
```

If you extracted the ZIP elsewhere, use that folder in the first command. Open [http://localhost:3000](http://localhost:3000) after the server starts. Keep PowerShell open while using the site. Press **Ctrl+C** to stop it.

## Apps and tools used

| Tool | What it does |
| --- | --- |
| Web browser | Runs the interface built with HTML, CSS and JavaScript |
| Node.js 24 and npm | Run the server, tests, imports and build commands |
| SQLite via `node:sqlite` | Stores the catalog, price history and server-side saved builds in one file |
| Docker Compose | Optionally runs the full app in a container and keeps the database in a volume |
| GitHub Actions and GitHub Pages | Build and publish the static frontend |

## Project file guide

| File or folder | What it contains |
| --- | --- |
| [index.html](index.html), [styles.css](styles.css), [interface.css](interface.css), [photo.css](photo.css) | Page layout and styling |
| [app.js](app.js), [engine.js](engine.js), [config.js](config.js) | Browser controls, compatibility rules, budget calculations and frontend settings |
| [data.js](data.js), [shops.js](shops.js), [images.js](images.js), [assets/](assets/) | Starter catalog, shopping links, photo mapping and product images |
| [server/](server/) | HTTP server, database access, catalog and price import scripts |
| [sql/schema.sql](sql/schema.sql), `var/pcparthub.sqlite` | Table definitions and the local database file |
| [examples/](examples/), [tests/](tests/), [tools/](tools/) | Sample imports, automated tests, and build and export scripts |
| [package.json](package.json), [.env.example](.env.example), [.node-version](.node-version) | Project commands, optional server settings and Node version |
| [Dockerfile](Dockerfile), [compose.yaml](compose.yaml), [.github/workflows/pages.yml](.github/workflows/pages.yml) | Container setup and GitHub Pages deployment |
| [PRICE-SOURCES.md](PRICE-SOURCES.md), [BUNDLE-SOURCES.md](BUNDLE-SOURCES.md), [IMAGE-SOURCES.md](IMAGE-SOURCES.md) | Sources for recorded prices, retailer bundles and photos |
| [PRODUCT-LINKS.csv](PRODUCT-LINKS.csv), [RETAILER-PRICES.csv](RETAILER-PRICES.csv), [PARTS-LIST.md](PARTS-LIST.md) | Shopping links, price records and the parts list |
| [START-HERE.md](START-HERE.md), [HOW-TO-RUN.txt](HOW-TO-RUN.txt) | Setup and startup instructions |

## Run the full website

Install **Node.js 24 LTS** from the [official Node.js download page](https://nodejs.org/en/download). The project requires Node.js 24 or newer; Node.js 24 is the tested major version. There are no third-party runtime dependencies and no separate database server to install.

Extract the ZIP into a folder named `PCPartHub` before running it. Open the folder containing `package.json`, `README.md` and the `server` directory. The commands below assume this folder is in Downloads; replace the sample path if you extract it elsewhere.

### Windows: PowerShell or Windows Terminal

Install the Windows Node.js installer, then reopen your terminal so it can find Node. Run:

```powershell
Set-Location -LiteralPath "$HOME\Downloads\PCPartHub"
node --version
node server/index.js
```

If you use Command Prompt instead:

```bat
cd /d "%USERPROFILE%\Downloads\PCPartHub"
node --version
node server/index.js
```

### macOS: Terminal

Install Node.js 24 for your Mac using the official download page. Choose the architecture matching your Mac: Apple Silicon uses ARM64; Intel uses x64. Reopen Terminal, then run:

```sh
cd "$HOME/Downloads/PCPartHub"
node --version
node server/index.js
```

### Linux: Terminal

Install Node.js 24 for your Linux distribution and architecture using the official download page's instructions. Check the installed version; your distribution's default `nodejs` package may be an older major version. Then run:

```sh
cd "$HOME/Downloads/PCPartHub"
node --version
node server/index.js
```

### Open, stop and restart

The version check should show `v24.x.x` or a newer supported major. When the terminal displays `PCPartHub running at http://localhost:3000`, visit **http://localhost:3000** in your browser. Keep that terminal open while using the website. Press **Ctrl+C** to stop it; run `node server/index.js` again from the same folder to restart it. Opening `index.html` directly does not start the backend.

The backend creates and seeds `var/pcparthub.sqlite` on its first launch. It serves the website and API together. Imported price records persist across restarts. Your current parts list stays in your browser and can be exported as JSON. SQLite is included with Node.js; you do not need MySQL, Python, XAMPP or a separate SQL installation.

Alternatively, use `npm start`. You do not need `npm install`.

### Optional configuration and a different port

Default settings work without creating a configuration file. To change them, copy `.env.example` to `.env` in the project root. Do this once, preserving an existing `.env` when updating.

Windows PowerShell:

```powershell
Copy-Item -LiteralPath .env.example -Destination .env
```

Windows Command Prompt:

```bat
copy .env.example .env
```

macOS or Linux:

```sh
cp .env.example .env
```

For example, change `PORT=3000` to `PORT=3001` in `.env`, restart the server, and open **http://localhost:3001**. The server and CLI commands load `.env` automatically. Existing terminal environment variables take precedence. The example's `ALLOWED_ORIGINS` placeholder is only needed for a separately hosted frontend; for local use you can leave that value empty.

| Setting | Default | Purpose |
| --- | --- | --- |
| PORT | 3000 | Web/API port |
| HOST | 127.0.0.1 | Use 0.0.0.0 on an external hosting service |
| DATABASE_PATH | var/pcparthub.sqlite | Persistent SQLite file |
| ALLOWED_ORIGINS | empty | Comma-separated exact frontend origins for cross-origin API access |

## Host the frontend on GitHub Pages

1. Create a GitHub repository and upload this project’s files to its root, including `.github/workflows/pages.yml`. Do not upload `var/`, `.env`, or database files.
2. Use a branch named `main`. If your branch has another name, change the branch in the workflow.
3. In the repository, open **Settings → Pages** and select **GitHub Actions** as the publishing source.
4. Push to `main`, or manually run **Test and deploy GitHub Pages** in the Actions tab.
5. The workflow runs tests, copies public frontend files to `dist/`, and deploys them. Your project URL will normally be `https://YOUR_USERNAME.github.io/YOUR_REPOSITORY/`.

The frontend works immediately with its bundled catalog and device storage. Relative asset paths also work under a repository subpath. The deployment artifact uses a file allowlist, so API code, database files and environment files are excluded.

Keep `images.js`, `shops.js`, `photo.css`, `interface.css` and the entire `assets/` folder when uploading. See `IMAGE-SOURCES.md` for individual photo credits. To replace a photo, add its full-size and 200-pixel thumbnail WebP files, then update that product's record in `images.js` with relative paths, dimensions, credit, original image URL and source page. Rebuild and restart the backend after changing the photo manifest; both the static build and server derive their public file allowlist from it.

GitHub Pages serves static HTML, CSS and JavaScript; it does not run this Node.js API or SQLite database. To load updated prices from the backend, deploy it as described below.

Official references: [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [custom deployment workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Host the backend and database

Use a Node.js 24+ host with **persistent writable storage**, or a Docker host. Run one application instance against one SQLite file. The storage must survive redeploys; an ephemeral filesystem will lose builds and price history.

Configure the host:

```text
HOST=0.0.0.0
PORT=3000
DATABASE_PATH=/your/persistent/storage/pcparthub.sqlite
ALLOWED_ORIGINS=https://YOUR_USERNAME.github.io
```

For a custom frontend domain, add its exact origin to `ALLOWED_ORIGINS`, separated by a comma. Include no path or trailing slash. Use the port supplied by your hosting service when required. Put the public backend behind HTTPS.

Use `node server/index.js` as the start command. There is no dependency installation or frontend compilation required to run the full server. The health check is `/api/health`.

After deploying, edit `config.js`:

```js
globalThis.PC_CONFIG = {
  apiBaseUrl: 'https://YOUR_BACKEND_DOMAIN'
};
```

Commit it to GitHub to redeploy the frontend. The value is a public origin, never a secret or a database credential. The website reads this configured public catalog automatically; there is no workspace connection control.

### Docker

Install Docker using its [official platform instructions](https://docs.docker.com/get-started/get-docker/). Start Docker Desktop on Windows/macOS, or the Docker service with the Compose plugin on Linux. Run these commands from the extracted project folder:

```sh
docker compose up --build -d
```

Open **http://localhost:3000**. Docker supplies Node.js inside the container, so a separate local Node installation is unnecessary for this option. View logs with `docker compose logs -f`. Stop with `docker compose down`, then restart with `docker compose up -d`.

The named volume `pcparthub-data` holds the database. Configure `ALLOWED_ORIGINS` in your environment before deploying a separate frontend. `docker compose down` retains the volume; do not use `docker compose down -v` if you need to retain its data. The container's database is separate from a database created by running Node directly. The supplied Compose file publishes port 3000 on the host; to restrict it to this computer, change its port mapping to `127.0.0.1:3000:3000`.

The Docker configuration is supplied but was not executed in the development environment.

## What the website does

- **PC builder:** all eight categories, immediate compatibility feedback, personal price quotes, build notes and JSON export/import.
- **Browse parts:** model, brand, spec and part-number search (try `RTX5070`, `250K+` or `G.Skill 32 GB`), category, brand and retailer filters, recorded-price filter, sorting, product photos, store comparisons and up to three same-category comparisons. Selecting a retailer filters to its recorded quotes and sorts by that store's price.
- **Bundle deals:** nationwide advertised Micro Center offers, AMD/Intel platform filters, package prices and exact-part savings. Applying a supported bundle changes the CPU, motherboard and RAM together. Additional ads link to the retailer. Changing an included product removes the discount.
- **Price tracker:** a device watchlist, retailer comparisons and actual price observations by date. A single observation is presented as one observation, with no fabricated chart history.

The website is permanently dark and responsive. Database administration stays in CLI tools; there is no database browser in the user interface.

### Keeping your current parts list

The current draft and watchlist are stored in the same browser. Use **Export parts list** to download a JSON backup and **Import build** to restore one. There is no workspace badge, saved-build page, or budget-planning screen.

The starter uses a priced RTX 5060 Twin Edge and RM750e power supply. All eight categories have dated quotes, so its estimate is complete. Browsing and the picker show parts with recorded prices by default; turn off that filter to see every model. A part without a usable quote shows **Check retailer**, and its missing cost is excluded from the known-price subtotal.

An untouched older starter draft upgrades the unpriced RTX 5070 and older starter power supply to the priced choices. Custom selections and personal price entries remain intact. Existing saved-build data is retained in the database and browser storage for compatibility.

## Keep products and prices current

### Real catalog and release policy

`data.js` is the initial public catalog and database seed. Product IDs are stable. Fields include product name, brand, category, specification source, introduction year, date precision and modeled specifications.

All listed products were introduced in 2019–2026. The last-ten-years policy is applied whenever the catalog is read and when catalogs are imported. For an exact known release date, use `releaseDate`. A year-only entry uses January 1 conservatively, excluding a boundary year unless the entire year lies inside the rolling window. A `family-year` entry identifies a family introduction rather than an exact kit/SKU release day; details label that distinction.

Manufacturer pages, datasheets and announcements provide the specs and introduction evidence. Retailer pages provide exact advertised bundle contents and observed prices. This is a curated catalog, not every PC product released in ten years.

### Import verified retailer observations

Prepare a JSON document with `prices` and optionally `bundles`. The included `examples/verified-prices.json` demonstrates the format using actual checked records.

```sh
node server/import-prices.js examples/verified-prices.json
```

Each price requires `componentId`, `retailerId`, positive integer `priceCents`, a real `capturedAt` date, an HTTPS `sourceUrl`, and a scope description. The source domain must match the retailer. Future dates, unknown products, negative prices and changed bundle contents are rejected.

The same import can include optional `stockChecks` and `retailerListings` arrays; see `examples/retailer-availability.json`. Both use `componentId`, `retailerId`, `sourceUrl` and `checkedAt`. A stock check also uses `status` (`available`, `out-of-stock` or `unknown`) and an optional plain-language `detail`. Use `unknown` when the store hides stock or the source cannot confirm current inventory. Listings contain only verified exact product URLs, never search results or substituted variants. A newer stock check supersedes an older check for the same product/store; a check older than its price observation cannot override the newer quote's status.

Bundle updates require `id`, `priceCents`, `regularCents`, `capturedAt`, `sourceUrl` and optionally the exact `parts` mapping. If the retailer substitutes a part, add a new bundle/product entry through a catalog import; do not change the meaning of an existing bundle ID.

Imports are transactional. A same-product/retailer/date observation replaces that date’s quote; observations on other dates remain in history. Builds and personal quotes are retained. Run imports only with observations you have actually checked.

Distributed catalog upgrades preserve owner observations. When a verified same-day seed quote corrects a prior distributed quote, the metadata identifies the exact superseded record; independently edited owner quotes remain intact. No external retailer credentials are included. Reliable automated Amazon or other retailer updates require an authorized data feed; the supplied importer accepts those verified observations.

For new products or retailers, export the catalog as JSON:

```sh
node tools/export-catalog.js catalog.json
```

Edit the exported file with verified entries matching `data.js`, then import it:

```sh
node server/import-catalog.js catalog.json
```

Catalog imports merge stable product IDs; existing database records and history are retained.

### Optional Micro Center refresh

```sh
node server/refresh-bundles.js
```

This conservative adapter requests the known bundle pages. It updates only when structured data verifies the exact product names, USD package price and regular comparison price. Changed markup, missing regular-price data, substitutions or blocked requests are reported as failures and preserve previous records and checked dates.

**Micro Center returned HTTP 403 to automated requests in this environment.** The included data was checked through its publicly accessible advertised pages. The refresh command is not a guaranteed live feed, does not bypass retailer access controls, and may require manual verified imports.

Source: [Micro Center U.S. bundle advertisements](https://www.microcenter.com/site/content/bundle-and-save.aspx).

### Update the GitHub Pages snapshot

After importing new verified records into the backend:

```sh
node tools/export-snapshot.js
node tools/build.js
```

The first command exports the filtered database catalog to `data.js`. Commit the updated file to refresh the static site. A connected frontend reads new records from the API when reloaded. Neither operation invents a fresh retailer price check.

## Expanded catalog

| Category | Parts |
| --- | ---: |
| CPUs | 33 |
| Motherboards | 18 |
| Graphics cards | 22 |
| RAM kits | 18 |
| SSDs | 16 |
| CPU coolers | 12 |
| Power supplies | 12 |
| Cases | 12 |
| **Total** | **143** |

See PARTS-LIST.md for every model and its source. The expansion includes Intel LGA1700 DDR4/DDR5 platforms, AM4/AM5 boards, Mini-ITX and Micro-ATX choices, low-profile and tower coolers, SFX/ATX supplies, 16–64GB RAM kits, and 500GB–4TB SSDs.

The server detects a changed bundled catalog on startup and merges new products into an existing database. It retains saved builds, private sessions, personal quotes, newer product checks, and owner-recorded observations, including existing same-date price records. Restart after replacing the source files; you do not need to delete your database.

51 tests include an upgrade from the original 48-part database, compact-platform checks, comparison against exhaustive budget results, a stress fixture with prices for every part, and local photo integrity/delivery checks. Synthetic stress-test prices exist only in the tests and never enter the shipped catalog.

## Database and API

### SQLite schema

The [schema file](sql/schema.sql) defines 12 tables. A foreign key links a row to a row in another table. For example, each price observation points to one product and one retailer.

| Table | Stores |
| --- | --- |
| `products` | Part ID, category, brand, model and release information |
| `specifications` | Up to one specs row per product, with fields such as socket and wattage stored as JSON |
| `retailers` | Store ID, name and website |
| `price_observations` | Product, retailer, price in cents, capture date, source and availability |
| `bundles` | A named combo deal linked to a retailer |
| `bundle_parts` | The product included in each category of a combo deal |
| `bundle_observations` | Dated bundle prices, regular prices and source links |
| `sessions` | Hashed workspace tokens and expiration dates |
| `builds` | Saved builds linked to a session, with optional bundle and notes |
| `build_parts` | The product selected for each category of a saved build |
| `build_quotes` | A custom price for a product in a saved build |
| `metadata` | Catalog snapshot, starter selection and import version details |

The database requires positive recorded prices and prevents duplicate observations for the same product, retailer and capture date. The price lookup index helps find recent observations. The [price import section](#import-verified-retailer-observations) shows how to load new observations.

### API endpoints

| Endpoint | Access | Behavior |
| --- | --- | --- |
| GET /api/health | Public | Server health |
| GET /api/catalog | Public | Recent products, observations and bundles |
| POST /api/session | Public | Create a private device workspace token |
| POST /api/check | Public | Validate a modeled parts selection |
| POST /api/optimize | Public | Find a list within a budget |
| GET /api/builds | Bearer token | List this workspace’s builds |
| POST /api/builds | Bearer token | Create a build |
| GET /api/builds/:id | Bearer token | Read a build |
| PUT /api/builds/:id | Bearer token | Update a build |
| DELETE /api/builds/:id | Bearer token | Delete a build |

The session, build-storage and optimization endpoints remain for compatibility with previous versions. The current frontend uses the public catalog and does not create server sessions or send authenticated build requests.

Requests that carry JSON must use `Content-Type: application/json`. The server limits body size, request rate and workspace build count. The public file allowlist excludes database files and environment files. Catalog/price imports are local owner CLI commands, with no public mutation endpoint.

Back up the database with a SQLite-aware backup tool, or stop the server cleanly before copying the database file. WAL files may contain current changes while the server is running.

## Validation

```sh
node --test tests/*.test.js
node tools/build.js
```

51 automated tests cover the actual SQLite database, persistence after reopening, API CRUD, token isolation, transaction validation, bundle arithmetic, stale observations, the release window, unknown prices, compatibility rules, budget constraints, photo credits and WebP delivery.

Browser checks cover the simplified navigation, priced starter, legacy-draft upgrade, personal-price preservation, search, photos, import/export, bundle application and phone layouts.

Tests use an isolated, dated fixture and fixed test clock. The production catalog and its rolling eligibility window still use the real current date.

The GitHub workflow has been prepared but cannot be verified on your account until the files are uploaded and Pages is enabled.

## Update an existing installation

Stop the running server with Ctrl+C. Back up your current project, including `var/`, `.env` and any customized `config.js`, before replacing files. Keep the entire `var/` folder, including any SQLite WAL/SHM files, together in the backup. Extract the new archive into a separate folder, copy your existing `var/` folder and `.env` into that new project, and reapply any custom backend URL in `config.js`. Only copy the database after the old server has stopped.

Start the new project with `node server/index.js`. Its startup migration merges the updated catalog without resetting the database. Continue using the same browser and address to retain the current draft and watchlist. Use **Export parts list** before switching devices or browser profiles. Previously saved records are preserved even though their dedicated page has been removed.

## Common startup problems

| Problem | What to do |
| --- | --- |
| `node` is not recognized / command not found | Install Node.js 24 and reopen the terminal; run `node --version` again. |
| Version is below 24 / SQLite or environment-file errors | Use Node.js 24 LTS and verify the terminal selects that installation. |
| Cannot find `server/index.js` | Change into the extracted folder containing `package.json` and `server/`. Do not run from inside the ZIP or `server/` itself. |
| `EADDRINUSE` / port 3000 is occupied | Stop the old instance, or set `PORT=3001` in `.env`, restart and visit the new port. |
| `EACCES`, `EPERM` or read-only database | Extract into a writable folder owned by your user, or choose a writable `DATABASE_PATH`. |
| Browser says connection refused | Keep the server terminal open, check its messages, and use the port it reports. |
| PowerShell blocks `npm.ps1` | Use `node server/index.js`; changing the execution policy is unnecessary. |
| Photos are missing | Keep `assets/products/`, `images.js` and `photo.css` with the rest of the files; extract the entire archive. |
| Current draft seems missing | Use the same browser/profile and original address, or restore an exported JSON file through Import build. |

Check **http://localhost:3000/api/health** (adjust the port if changed). A running full backend returns JSON containing `"ok": true`. macOS, Linux and Docker instructions are supplied for those environments; runtime and browser verification for this release was performed on Windows with Node.js 24.

## Modeled limits

The compatibility checklist checks socket, memory generation/capacity, GPU length, board size, CPU cooler socket/height, M.2 connection, PSU format, GPU power connection and PSU capacity. It does not establish guaranteed build compatibility: BIOS/CPU support, RAM QVL, overclocked memory profiles, cooler thermal performance, PSU cable counts/length, drive-cage clearance and shared motherboard lanes still require maker/assembly review.

Power is a disclosed planning allowance: Intel maximum turbo power, or AMD TDP × 1.35, plus GPU board power and a 75 W allowance for other components. The PSU check uses 20% reserve and the GPU maker’s minimum recommendation. It is not a measured load or an official AMD maximum-power specification.

The legacy optimization API evaluates compatible CPU/board/RAM platforms, GPUs and SSD choices. It caches the cheapest fitting case/cooler/PSU combination for each platform and GPU, because these parts have no preference score and costlier equivalent physical combinations cannot improve the result. Other preferences use transparent feature proxies (core count, VRAM, RAM capacity and X3D), not measured performance scores or guaranteed FPS.

No checkout, payment processing, live inventory, email alerts, account recovery or all-retailer scraping is implied.

## Project

Original project concept: Parth Mistry & Meet Chaudhari, CSCI 4560, Middle Tennessee State University. This implementation uses SQLite to make the complete backend directly runnable with Node.js; the database and API are included, rather than requiring a separate MySQL installation.

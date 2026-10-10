# PC-Build Compatibility & Price Tracker

Starter code for the CSCI 4560 project: a website that checks PC part compatibility and finds the cheapest price.

## Files

| File | What it is |
|---|---|
| `db/01_schema.sql` | Creates every table (component is the central one) |
| `db/02_seed.sql` | Sample parts, retailers, and prices (demo values) |
| `backend/server.js` | Node.js + Express backend that runs the SQL |
| `frontend/index.html` | The web page: pick parts, check the build, see prices |
| `Dockerfile`, `docker-compose.yml` | Run the website and MySQL in containers |

## Run it with Docker

```
docker compose up --build
```

Then open http://localhost:3000

Change the two passwords in `docker-compose.yml` before putting it on a public server.

To reload the database after editing the `.sql` files:

```
docker compose down -v
docker compose up --build
```

## Run it without Docker

1. Create a MySQL database called `pcbuild` and a user `pcbuild` with password `change_me`.
2. Load `db/01_schema.sql`, then `db/02_seed.sql`.
3. In the `backend` folder run `npm install`, then `node server.js`.
4. Open http://localhost:3000

## API

| Request | What it returns |
|---|---|
| `GET /api/parts?category=CPU` | Every part in a category |
| `GET /api/compatible-motherboards?cpu_id=1` | Motherboards with the same socket as the CPU |
| `POST /api/check-build` | Socket, wattage, and clearance results for a build |
| `GET /api/cheapest?component_id=1` | Lowest 30-day price at each retailer, cheapest first |

# PC-Build Compatibility & Price Tracker

A relational database that models PC components, their specifications, and their prices across retailers — then uses SQL to check whether a build is compatible and find the best deals.

> Semester project for **CSCI 4560/5560 — Database Management Systems**, Middle Tennessee State University.

**Team:** Parth Mistry · Meet Chaudhari
**Instructor:** Dr. Khem N. Poudel

---

## Overview

Building a PC means answering two hard questions over and over: *do these parts actually work together*, and *where are they cheapest right now*? Compatibility depends on sockets, chipsets, wattage, and physical clearance, and prices differ by retailer and change day to day.

This project brings parts, specs, and prices into one normalized database so those questions become simple SQL queries.

## Features

- **Compatibility Checker** — validates a build against socket, wattage, and clearance rules before you buy.
- **Price Tracker** — records each part's price history per retailer and finds the cheapest source.
- **Build Optimizer** — assembles the best compatible build for a target budget.

## Database Design

`component` is the central entity. Every part is a component; type-specific details live in a spec table (`cpu`, `gpu`, `motherboard`, …). Builds and prices connect to components through join tables.

### Entity–Relationship Diagram

```mermaid
erDiagram
    CATEGORY      ||--o{ COMPONENT     : classifies
    COMPONENT     ||--o| CPU           : specs
    COMPONENT     ||--o| GPU           : specs
    COMPONENT     ||--o| MOTHERBOARD   : specs
    COMPONENT     ||--o| RAM           : specs
    COMPONENT     ||--o| PSU           : specs
    COMPONENT     ||--o| PC_CASE       : specs
    USER          ||--o{ BUILD         : creates
    BUILD         ||--o{ BUILD_PART    : contains
    COMPONENT     ||--o{ BUILD_PART    : "used in"
    RETAILER      ||--o{ PRICE_HISTORY : lists
    COMPONENT     ||--o{ PRICE_HISTORY : "priced by"
```

### Tables at a glance

| Table | Purpose | Key columns |
|---|---|---|
| `category` | Part categories (CPU, GPU, …) | `category_id` (PK), `name` |
| `component` | Every part in the catalog | `component_id` (PK), `category_id` (FK), `brand`, `model` |
| `cpu` `gpu` `motherboard` `ram` `psu` `pc_case` | Type-specific specs, one row per component | `component_id` (PK/FK) + attributes (socket, tdp, form_factor, …) |
| `user` | Accounts | `user_id` (PK), `name`, `email` |
| `build` | A user's PC build | `build_id` (PK), `user_id` (FK), `name`, `created_at` |
| `build_part` | Parts in a build **(M:N join)** | `build_id` (FK), `component_id` (FK), `quantity` |
| `retailer` | Stores that sell parts | `retailer_id` (PK), `name`, `url` |
| `price_history` | Price per part, per retailer, per day **(M:N, time-series)** | `price_id` (PK), `component_id` (FK), `retailer_id` (FK), `price`, `captured_at` |
| `compatibility_rule` | Rules applied across specs | `rule_id` (PK), `name`, `description` |

### Key relationships

- **Build ⇄ Component** — many-to-many through `build_part`, which also stores the quantity of each part.
- **Component ⇄ Retailer** — many-to-many through `price_history`, with a timestamp on every row, giving a price time-series.
- **Compatibility rules** operate over the spec tables — e.g. `motherboard.socket = cpu.socket`, `psu.wattage ≥ SUM(tdp)`, `pc_case.max_gpu_length ≥ gpu.length`.

## Example Queries

```sql
-- Motherboards compatible with a given CPU (socket match)
SELECT mb_c.name AS motherboard
FROM component cpu_c
JOIN cpu              ON cpu.component_id = cpu_c.component_id
JOIN motherboard mb   ON mb.socket = cpu.socket
JOIN component mb_c   ON mb_c.component_id = mb.component_id
WHERE cpu_c.name = 'Ryzen 7 9700X';
```

```sql
-- Lowest price in the last 30 days for each part, by retailer
SELECT c.name AS part, r.name AS retailer, MIN(p.price) AS best_price
FROM price_history p
JOIN component c ON c.component_id = p.component_id
JOIN retailer  r ON r.retailer_id = p.retailer_id
WHERE p.captured_at >= NOW() - INTERVAL 30 DAY
GROUP BY c.name, r.name;
```

## Tech Stack

- **Database:** MySQL 8+ *(or PostgreSQL 14+ — adjust the setup commands below to match)*
- **Language:** SQL

## Getting Started

### Prerequisites

- A running MySQL (or PostgreSQL) server
- A SQL client (`mysql` CLI, MySQL Workbench, DBeaver, etc.)

### Setup

```bash
# 1. Clone the repo
git clone <your-repo-url>
cd pc-build-tracker

# 2. Create the database
mysql -u root -p -e "CREATE DATABASE pc_build_tracker;"

# 3. Load the schema and sample data
mysql -u root -p pc_build_tracker < sql/schema.sql
mysql -u root -p pc_build_tracker < sql/seed.sql

# 4. Run a query
mysql -u root -p pc_build_tracker < sql/queries/compatible_boards.sql
```

> On PostgreSQL, use `psql -d pc_build_tracker -f sql/schema.sql` instead.

## Project Structure

```
pc-build-tracker/
├── sql/
│   ├── schema.sql          # table definitions
│   ├── seed.sql            # sample parts, retailers, and prices
│   └── queries/            # feature queries
│       ├── compatible_boards.sql
│       ├── cheapest_prices.sql
│       └── best_build_under_budget.sql
├── docs/
│   └── erd.png             # ER diagram
└── README.md
```

## Roadmap

- [x] Schema design
- [ ] Seed data (sample catalog + price snapshots)
- [ ] Core feature queries
- [ ] Compatibility rule checks
- [ ] Price-prediction model *(stretch goal — potential IEEE/ACM paper)*

## Team

| Name | Role |
|---|---|
| Parth Mistry | Schema design, queries |
| Meet Chaudhari | Seed data, compatibility rules |

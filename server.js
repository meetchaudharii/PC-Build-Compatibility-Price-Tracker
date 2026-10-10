// PC-Build Compatibility & Price Tracker - backend
//
// The browser never talks to the database directly.
// The page sends a request here, this file runs the SQL, and sends the answer back as JSON.
//
// Run it:   npm install   then   node server.js
// Open:     http://localhost:3000

const express = require("express");
const mysql = require("mysql2/promise");
const path = require("path");

const app = express();
app.use(express.json());

// Serve the website (frontend/index.html) from the same server.
app.use(express.static(path.join(__dirname, "..", "frontend")));

// Database connection settings. Docker passes these in as environment variables.
const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "pcbuild",
    password: process.env.DB_PASSWORD || "change_me",
    database: process.env.DB_NAME || "pcbuild",
});

// Watts we allow for everything that is not the CPU or GPU (board, RAM, drives, fans).
const OTHER_PARTS_WATTS = 100;

// Turns "7" into 7. Returns null if the value is not a positive whole number.
function readId(value) {
    const id = Number(value);
    if (Number.isInteger(id) && id > 0) {
        return id;
    }
    return null;
}

// ---------------------------------------------------------------------------
// GET /api/parts?category=CPU
// Lists every part in one category (used to fill the dropdowns on the page).
// ---------------------------------------------------------------------------
app.get("/api/parts", async function (req, res) {
    const category = req.query.category;
    if (!category) {
        res.status(400).json({ error: "category is required, for example ?category=CPU" });
        return;
    }

    // The ? is filled in safely by the database driver (this prevents SQL injection).
    const sql = `
        SELECT c.component_id, c.brand, c.model
        FROM   component c
        JOIN   category cat ON cat.category_id = c.category_id
        WHERE  cat.name = ?
        ORDER  BY c.brand, c.model`;

    const [rows] = await pool.query(sql, [category]);
    res.json(rows);
});

// ---------------------------------------------------------------------------
// GET /api/compatible-motherboards?cpu_id=1
// Motherboards whose socket matches the chosen CPU.
// ---------------------------------------------------------------------------
app.get("/api/compatible-motherboards", async function (req, res) {
    const cpuId = readId(req.query.cpu_id);
    if (cpuId === null) {
        res.status(400).json({ error: "cpu_id is required" });
        return;
    }

    const sql = `
        SELECT c.component_id, c.brand, c.model, mb.socket
        FROM   cpu
        JOIN   motherboard mb ON mb.socket = cpu.socket
        JOIN   component c    ON c.component_id = mb.component_id
        WHERE  cpu.component_id = ?
        ORDER  BY c.brand, c.model`;

    const [rows] = await pool.query(sql, [cpuId]);
    res.json(rows);
});

// ---------------------------------------------------------------------------
// POST /api/check-build
// Body: { "cpu_id": 1, "motherboard_id": 3, "gpu_id": 6, "psu_id": 9, "case_id": 11 }
// Runs the three compatibility rules: socket, wattage, clearance.
// ---------------------------------------------------------------------------
app.post("/api/check-build", async function (req, res) {
    const body = req.body || {};
    const cpuId = readId(body.cpu_id);
    const boardId = readId(body.motherboard_id);
    const gpuId = readId(body.gpu_id);
    const psuId = readId(body.psu_id);
    const caseId = readId(body.case_id);

    if (cpuId === null || boardId === null || gpuId === null || psuId === null || caseId === null) {
        res.status(400).json({ error: "cpu_id, motherboard_id, gpu_id, psu_id and case_id are all required" });
        return;
    }

    const results = [];

    // RULE 1 - SOCKET: the CPU's socket must match the motherboard's socket.
    const socketSql = `
        SELECT cpu.socket AS cpu_socket,
               mb.socket  AS board_socket,
               (cpu.socket = mb.socket) AS passes
        FROM   cpu
        CROSS  JOIN motherboard mb
        WHERE  cpu.component_id = ?
          AND  mb.component_id  = ?`;
    const [socketRows] = await pool.query(socketSql, [cpuId, boardId]);

    // RULE 2 - WATTAGE: the power supply must cover the CPU + GPU + the other parts.
    const wattageSql = `
        SELECT psu.wattage AS psu_watts,
               (cpu.tdp_watts + gpu.tdp_watts + ?) AS needed_watts,
               (psu.wattage >= cpu.tdp_watts + gpu.tdp_watts + ?) AS passes
        FROM   psu
        CROSS  JOIN cpu
        CROSS  JOIN gpu
        WHERE  psu.component_id = ?
          AND  cpu.component_id = ?
          AND  gpu.component_id = ?`;
    const [wattageRows] = await pool.query(wattageSql, [OTHER_PARTS_WATTS, OTHER_PARTS_WATTS, psuId, cpuId, gpuId]);

    // RULE 3 - CLEARANCE: the graphics card must be short enough to fit in the case.
    const clearanceSql = `
        SELECT gpu.length_mm AS gpu_length,
               pc_case.max_gpu_length_mm AS case_room,
               (gpu.length_mm <= pc_case.max_gpu_length_mm) AS passes
        FROM   gpu
        CROSS  JOIN pc_case
        WHERE  gpu.component_id     = ?
          AND  pc_case.component_id = ?`;
    const [clearanceRows] = await pool.query(clearanceSql, [gpuId, caseId]);

    // If a query returns no row, one of the ids was not a part of the right type.
    if (socketRows.length === 0 || wattageRows.length === 0 || clearanceRows.length === 0) {
        res.status(404).json({ error: "One of the selected parts was not found" });
        return;
    }

    const socket = socketRows[0];
    if (socket.passes === 1) {
        results.push({ rule: "Socket", passes: true, message: "CPU and motherboard are both " + socket.cpu_socket + "." });
    } else {
        results.push({ rule: "Socket", passes: false, message: "CPU is " + socket.cpu_socket + " but the motherboard is " + socket.board_socket + "." });
    }

    const wattage = wattageRows[0];
    if (wattage.passes === 1) {
        results.push({ rule: "Wattage", passes: true, message: "Build needs about " + wattage.needed_watts + " W and the power supply gives " + wattage.psu_watts + " W." });
    } else {
        results.push({ rule: "Wattage", passes: false, message: "Build needs about " + wattage.needed_watts + " W but the power supply only gives " + wattage.psu_watts + " W." });
    }

    const clearance = clearanceRows[0];
    if (clearance.passes === 1) {
        results.push({ rule: "Clearance", passes: true, message: "The " + clearance.gpu_length + " mm graphics card fits (case allows " + clearance.case_room + " mm)." });
    } else {
        results.push({ rule: "Clearance", passes: false, message: "The graphics card is " + clearance.gpu_length + " mm but the case only allows " + clearance.case_room + " mm." });
    }

    // The build is compatible only if every rule passed.
    let compatible = true;
    for (let i = 0; i < results.length; i++) {
        if (results[i].passes === false) {
            compatible = false;
        }
    }

    res.json({ compatible: compatible, results: results });
});

// ---------------------------------------------------------------------------
// GET /api/cheapest?component_id=1
// Lowest price in the last 30 days at each retailer, cheapest retailer first.
// ---------------------------------------------------------------------------
app.get("/api/cheapest", async function (req, res) {
    const componentId = readId(req.query.component_id);
    if (componentId === null) {
        res.status(400).json({ error: "component_id is required" });
        return;
    }

    const sql = `
        SELECT c.brand, c.model, r.name AS retailer, MIN(p.price) AS best_price
        FROM   price_history p
        JOIN   component c ON c.component_id = p.component_id
        JOIN   retailer  r ON r.retailer_id  = p.retailer_id
        WHERE  p.component_id = ?
          AND  p.captured_at >= NOW() - INTERVAL 30 DAY
        GROUP  BY c.brand, c.model, r.name
        ORDER  BY best_price ASC`;

    const [rows] = await pool.query(sql, [componentId]);
    res.json(rows);
});

// If anything above throws (for example the database is down), send a clean error.
app.use(function (err, req, res, next) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong on the server" });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, function () {
    console.log("PC-Build Tracker running at http://localhost:" + port);
});

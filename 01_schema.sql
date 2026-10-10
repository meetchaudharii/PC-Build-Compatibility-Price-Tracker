-- PC-Build Compatibility & Price Tracker
-- 01_schema.sql : creates every table.
-- "component" is the central table. Spec tables, builds, and prices all point to it.

-- ---------- CATALOG ----------

CREATE TABLE category (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(30) NOT NULL UNIQUE          -- CPU, Motherboard, GPU, RAM, PSU, Case
);

CREATE TABLE component (
    component_id INT AUTO_INCREMENT PRIMARY KEY,
    category_id  INT NOT NULL,
    brand        VARCHAR(50)  NOT NULL,
    model        VARCHAR(100) NOT NULL,
    UNIQUE (brand, model),
    FOREIGN KEY (category_id) REFERENCES category (category_id)
);

-- ---------- SPEC TABLES (one row per component of that type) ----------

CREATE TABLE cpu (
    component_id INT PRIMARY KEY,
    socket       VARCHAR(20) NOT NULL,               -- AM5, LGA1700, ...
    cores        INT NOT NULL,
    tdp_watts    INT NOT NULL,
    FOREIGN KEY (component_id) REFERENCES component (component_id)
);

CREATE TABLE motherboard (
    component_id INT PRIMARY KEY,
    socket       VARCHAR(20) NOT NULL,
    form_factor  VARCHAR(20) NOT NULL,               -- ATX, Micro-ATX, Mini-ITX
    ram_type     VARCHAR(10) NOT NULL,               -- DDR4, DDR5
    FOREIGN KEY (component_id) REFERENCES component (component_id)
);

CREATE TABLE gpu (
    component_id INT PRIMARY KEY,
    length_mm    INT NOT NULL,
    tdp_watts    INT NOT NULL,
    FOREIGN KEY (component_id) REFERENCES component (component_id)
);

CREATE TABLE ram (
    component_id INT PRIMARY KEY,
    ram_type     VARCHAR(10) NOT NULL,
    capacity_gb  INT NOT NULL,
    FOREIGN KEY (component_id) REFERENCES component (component_id)
);

CREATE TABLE psu (
    component_id INT PRIMARY KEY,
    wattage      INT NOT NULL,
    FOREIGN KEY (component_id) REFERENCES component (component_id)
);

-- "case" is a reserved word in SQL, so the table is called pc_case.
CREATE TABLE pc_case (
    component_id      INT PRIMARY KEY,
    form_factor       VARCHAR(20) NOT NULL,
    max_gpu_length_mm INT NOT NULL,
    FOREIGN KEY (component_id) REFERENCES component (component_id)
);

-- ---------- PRICING ----------

CREATE TABLE retailer (
    retailer_id INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(50)  NOT NULL UNIQUE,
    website     VARCHAR(100)
);

-- M:N between component and retailer.
-- One row per part x retailer x day = a price time-series.
CREATE TABLE price_history (
    component_id INT  NOT NULL,
    retailer_id  INT  NOT NULL,
    captured_at  DATE NOT NULL,
    price        DECIMAL(10, 2) NOT NULL,
    PRIMARY KEY (component_id, retailer_id, captured_at),
    FOREIGN KEY (component_id) REFERENCES component (component_id),
    FOREIGN KEY (retailer_id)  REFERENCES retailer (retailer_id)
);

-- ---------- BUILDS ----------

CREATE TABLE app_user (
    user_id  INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50)  NOT NULL UNIQUE,
    email    VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE build (
    build_id   INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT NOT NULL,
    name       VARCHAR(100) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES app_user (user_id)
);

-- M:N between build and component: the parts chosen for a build (+ quantity).
CREATE TABLE build_part (
    build_id     INT NOT NULL,
    component_id INT NOT NULL,
    quantity     INT NOT NULL DEFAULT 1,
    PRIMARY KEY (build_id, component_id),
    FOREIGN KEY (build_id)     REFERENCES build (build_id),
    FOREIGN KEY (component_id) REFERENCES component (component_id)
);

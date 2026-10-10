-- PC-Build Compatibility & Price Tracker
-- 02_seed.sql : SAMPLE DATA so the site has something to show.
-- The specs and prices below are demo values, not live retailer data.

INSERT INTO category (category_id, name) VALUES
    (1, 'CPU'),
    (2, 'Motherboard'),
    (3, 'GPU'),
    (4, 'RAM'),
    (5, 'PSU'),
    (6, 'Case');

INSERT INTO component (component_id, category_id, brand, model) VALUES
    (1,  1, 'AMD',           'Ryzen 7 9700X'),
    (2,  1, 'Intel',         'Core i5-14600K'),
    (3,  2, 'MSI',           'MAG B650 Tomahawk WiFi'),
    (4,  2, 'ASUS',          'TUF Gaming B650-Plus WiFi'),
    (5,  2, 'MSI',           'PRO Z790-A WiFi'),
    (6,  3, 'NVIDIA',        'GeForce RTX 4070 Super'),
    (7,  3, 'ASUS',          'ROG Strix RTX 4090'),
    (8,  4, 'Corsair',       'Vengeance 32GB DDR5-6000'),
    (9,  5, 'Corsair',       'RM750e'),
    (10, 5, 'EVGA',          '500 W1'),
    (11, 6, 'NZXT',          'H5 Flow'),
    (12, 6, 'Cooler Master', 'NR200');

INSERT INTO cpu (component_id, socket, cores, tdp_watts) VALUES
    (1, 'AM5',     8,  65),
    (2, 'LGA1700', 14, 125);

INSERT INTO motherboard (component_id, socket, form_factor, ram_type) VALUES
    (3, 'AM5',     'ATX', 'DDR5'),
    (4, 'AM5',     'ATX', 'DDR5'),
    (5, 'LGA1700', 'ATX', 'DDR5');

INSERT INTO gpu (component_id, length_mm, tdp_watts) VALUES
    (6, 244, 220),
    (7, 358, 450);

INSERT INTO ram (component_id, ram_type, capacity_gb) VALUES
    (8, 'DDR5', 32);

INSERT INTO psu (component_id, wattage) VALUES
    (9,  750),
    (10, 500);

INSERT INTO pc_case (component_id, form_factor, max_gpu_length_mm) VALUES
    (11, 'ATX',      365),
    (12, 'Mini-ITX', 330);

INSERT INTO retailer (retailer_id, name, website) VALUES
    (1, 'Amazon',       'amazon.com'),
    (2, 'Newegg',       'newegg.com'),
    (3, 'Micro Center', 'microcenter.com'),
    (4, 'Best Buy',     'bestbuy.com');

-- Two price captures per part and retailer: 20 days ago and today.
-- Dates are relative to today so the "last 30 days" query always finds rows.
SET @old = CURDATE() - INTERVAL 20 DAY;
SET @new = CURDATE();

INSERT INTO price_history (component_id, retailer_id, captured_at, price) VALUES
    (1,  1, @old, 329.00),  (1,  1, @new, 319.99),
    (1,  2, @old, 334.99),  (1,  2, @new, 324.99),
    (2,  1, @old, 299.99),  (2,  1, @new, 289.99),
    (2,  2, @old, 309.99),  (2,  2, @new, 294.99),
    (3,  1, @old, 199.99),  (3,  1, @new, 189.99),
    (3,  3, @old, 194.99),  (3,  3, @new, 179.99),
    (4,  1, @old, 179.99),  (4,  1, @new, 169.99),
    (4,  2, @old, 174.99),  (4,  2, @new, 174.99),
    (5,  1, @old, 219.99),  (5,  1, @new, 209.99),
    (5,  2, @old, 229.99),  (5,  2, @new, 214.99),
    (6,  1, @old, 599.99),  (6,  1, @new, 589.99),
    (6,  4, @old, 599.99),  (6,  4, @new, 599.99),
    (7,  1, @old, 1999.99), (7,  1, @new, 1949.99),
    (7,  2, @old, 2049.99), (7,  2, @new, 1999.99),
    (8,  1, @old, 104.99),  (8,  1, @new, 99.99),
    (8,  2, @old, 109.99),  (8,  2, @new, 94.99),
    (9,  1, @old, 99.99),   (9,  1, @new, 89.99),
    (9,  4, @old, 104.99),  (9,  4, @new, 99.99),
    (10, 1, @old, 44.99),   (10, 1, @new, 42.99),
    (10, 2, @old, 46.99),   (10, 2, @new, 39.99),
    (11, 1, @old, 94.99),   (11, 1, @new, 89.99),
    (11, 4, @old, 94.99),   (11, 4, @new, 94.99),
    (12, 1, @old, 79.99),   (12, 1, @new, 74.99),
    (12, 2, @old, 84.99),   (12, 2, @new, 79.99);

-- One sample user with one saved build.
INSERT INTO app_user (user_id, username, email) VALUES
    (1, 'demo', 'demo@example.com');

INSERT INTO build (build_id, user_id, name) VALUES
    (1, 1, 'Ryzen gaming build');

INSERT INTO build_part (build_id, component_id, quantity) VALUES
    (1, 1,  1),
    (1, 3,  1),
    (1, 6,  1),
    (1, 8,  1),
    (1, 9,  1),
    (1, 11, 1);

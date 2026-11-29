import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TURSO_URL = (process.env.TURSO_DATABASE_URL || '').trim().replace(/^libsql:\/\//i, 'https://').replace(/\/+$/, '');
const TURSO_TOKEN = (process.env.TURSO_AUTH_TOKEN || '').trim();
const isTurso = Boolean(TURSO_URL && TURSO_TOKEN);

let localSqlite = null;
let dbPath = null;

if (!isTurso) {
  const customDbPath = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : null;
  const dataDir = customDbPath
    ? path.dirname(customDbPath)
    : process.env.VERCEL
      ? path.join(os.tmpdir(), 'noor-zari-data')
      : path.join(__dirname, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  dbPath = customDbPath || path.join(dataDir, 'noor_zari.sqlite');
  localSqlite = new DatabaseSync(dbPath);
  localSqlite.exec('PRAGMA journal_mode = WAL;');
  localSqlite.exec('PRAGMA foreign_keys = ON;');
}

export const storageInfo = {
  dbPath: isTurso ? TURSO_URL : dbPath,
  persistent: isTurso ? true : Boolean(process.env.DB_PATH || !process.env.VERCEL),
  mode: isTurso
    ? 'turso-cloud-sqlite'
    : process.env.DB_PATH
      ? 'persistent-custom-sqlite'
      : process.env.VERCEL
        ? 'ephemeral-tmp-sqlite'
        : 'local-sqlite',
};

function encodeTursoArg(val) {
  if (val === null || val === undefined) return { type: 'null' };
  if (typeof val === 'boolean') return { type: 'integer', value: val ? '1' : '0' };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { type: 'null' };
    return Number.isInteger(val)
      ? { type: 'integer', value: String(val) }
      : { type: 'float', value: val };
  }
  return { type: 'text', value: String(val) };
}

function decodeTursoCell(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer' || cell.type === 'float') return Number(cell.value);
  return cell.value;
}

function decodeTursoRows(result) {
  const cols = (result?.cols || []).map((c) => c.name);
  return (result?.rows || []).map((row) => {
    const obj = {};
    for (let i = 0; i < cols.length; i += 1) {
      obj[cols[i]] = decodeTursoCell(row[i]);
    }
    return obj;
  });
}

async function tursoPipeline(requests, baton = null, overrideBaseUrl = null) {
  const endpoint = `${overrideBaseUrl || TURSO_URL}/v2/pipeline`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TURSO_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ baton, requests }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Turso HTTP error (${res.status})`);
  }
  const firstErr = (data.results || []).find((r) => r.type === 'error');
  if (firstErr) {
    throw new Error(firstErr.error?.message || 'Turso SQL execution failed');
  }
  return data;
}

function splitSqlStatements(sql) {
  const out = [];
  let cur = '';
  let inSingle = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingle = !inSingle;
      cur += ch;
    } else if (ch === ';' && !inSingle) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function createRunner(session = null) {
  return {
    async get(sql, ...params) {
      if (!isTurso) {
        return localSqlite.prepare(sql).get(...params);
      }
      const reqs = [{ type: 'execute', stmt: { sql, args: params.map(encodeTursoArg) } }];
      if (!session) reqs.push({ type: 'close' });
      const data = await tursoPipeline(reqs, session?.baton || null, session?.baseUrl || null);
      if (session) {
        session.baton = data.baton;
        if (data.base_url) session.baseUrl = data.base_url;
      }
      const rows = decodeTursoRows(data.results[0]?.response?.result);
      return rows[0];
    },

    async all(sql, ...params) {
      if (!isTurso) {
        return localSqlite.prepare(sql).all(...params);
      }
      const reqs = [{ type: 'execute', stmt: { sql, args: params.map(encodeTursoArg) } }];
      if (!session) reqs.push({ type: 'close' });
      const data = await tursoPipeline(reqs, session?.baton || null, session?.baseUrl || null);
      if (session) {
        session.baton = data.baton;
        if (data.base_url) session.baseUrl = data.base_url;
      }
      return decodeTursoRows(data.results[0]?.response?.result);
    },

    async run(sql, ...params) {
      if (!isTurso) {
        const res = localSqlite.prepare(sql).run(...params);
        return {
          lastInsertRowid: Number(res.lastInsertRowid || 0),
          changes: Number(res.changes || 0),
        };
      }
      const reqs = [{ type: 'execute', stmt: { sql, args: params.map(encodeTursoArg) } }];
      if (!session) reqs.push({ type: 'close' });
      const data = await tursoPipeline(reqs, session?.baton || null, session?.baseUrl || null);
      if (session) {
        session.baton = data.baton;
        if (data.base_url) session.baseUrl = data.base_url;
      }
      const result = data.results[0]?.response?.result || {};
      return {
        lastInsertRowid: Number(result.last_insert_rowid || 0),
        changes: Number(result.affected_row_count || 0),
      };
    },

    async exec(sql) {
      if (!isTurso) {
        localSqlite.exec(sql);
        return;
      }
      const stmts = splitSqlStatements(sql);
      if (stmts.length === 0) return;
      const reqs = stmts.map((s) => ({ type: 'execute', stmt: { sql: s, args: [] } }));
      if (!session) reqs.push({ type: 'close' });
      const data = await tursoPipeline(reqs, session?.baton || null, session?.baseUrl || null);
      if (session) {
        session.baton = data.baton;
        if (data.base_url) session.baseUrl = data.base_url;
      }
    },
  };
}

const baseRunner = createRunner(null);

export const db = {
  ...baseRunner,
  async transaction(fn) {
    if (!isTurso) {
      localSqlite.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(baseRunner);
        localSqlite.exec('COMMIT');
        return result;
      } catch (err) {
        try { localSqlite.exec('ROLLBACK'); } catch {}
        throw err;
      }
    }

    const beginData = await tursoPipeline([{ type: 'execute', stmt: { sql: 'BEGIN IMMEDIATE', args: [] } }], null, null);
    const session = {
      baton: beginData.baton,
      baseUrl: beginData.base_url || null,
    };
    const txRunner = createRunner(session);
    try {
      const result = await fn(txRunner);
      await tursoPipeline(
        [{ type: 'execute', stmt: { sql: 'COMMIT', args: [] } }, { type: 'close' }],
        session.baton,
        session.baseUrl
      );
      return result;
    } catch (err) {
      try {
        await tursoPipeline(
          [{ type: 'execute', stmt: { sql: 'ROLLBACK', args: [] } }, { type: 'close' }],
          session.baton,
          session.baseUrl
        );
      } catch {}
      throw err;
    }
  },
};

let initPromise = null;

export function initDatabase() {
  if (!initPromise) {
    initPromise = runMigrationsAndSeed().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function runMigrationsAndSeed() {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      auth_provider TEXT NOT NULL DEFAULT 'local',
      loyalty_points INTEGER NOT NULL DEFAULT 250,
      referral_code TEXT UNIQUE,
      referred_by TEXT DEFAULT NULL,
      membership_tier TEXT NOT NULL DEFAULT 'Pearl',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      label TEXT NOT NULL DEFAULT 'Home',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      line1 TEXT NOT NULL,
      line2 TEXT DEFAULT '',
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_measurements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      bust REAL,
      waist REAL,
      hip REAL,
      shoulder REAL,
      height_cm REAL,
      dress_length TEXT DEFAULT 'Standard Floor Length',
      recommended_size TEXT DEFAULT 'M',
      fit_notes TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_bridal INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS dresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      designer TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      occasion TEXT NOT NULL,
      original_price INTEGER NOT NULL,
      rental_price_3day INTEGER NOT NULL,
      rental_price_5day INTEGER NOT NULL,
      rental_price_7day INTEGER NOT NULL,
      security_deposit INTEGER NOT NULL,
      sizes_json TEXT NOT NULL,
      size_stock_json TEXT NOT NULL,
      colors_json TEXT NOT NULL,
      fabric TEXT NOT NULL,
      embroidery TEXT NOT NULL,
      description TEXT NOT NULL,
      images_json TEXT NOT NULL,
      view_360_json TEXT NOT NULL,
      rating_avg REAL NOT NULL DEFAULT 4.8,
      review_count INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_trending INTEGER NOT NULL DEFAULT 0,
      is_bestseller INTEGER NOT NULL DEFAULT 0,
      express_hub_pincodes_json TEXT NOT NULL DEFAULT '[]',
      matching_partner_dress_id INTEGER DEFAULT NULL,
      matching_jewellery_json TEXT NOT NULL DEFAULT '[]',
      gender TEXT NOT NULL DEFAULT 'women',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'CONFIRMED_SANDBOX',
      payment_method TEXT NOT NULL,
      payment_mode TEXT NOT NULL DEFAULT 'SANDBOX_DEMO',
      payment_status TEXT NOT NULL DEFAULT 'PAID_SANDBOX',
      razorpay_order_id TEXT DEFAULT NULL,
      subtotal_rental INTEGER NOT NULL,
      styling_total INTEGER NOT NULL DEFAULT 0,
      security_deposit INTEGER NOT NULL,
      delivery_fee INTEGER NOT NULL DEFAULT 0,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      coupon_code TEXT DEFAULT NULL,
      total_payable INTEGER NOT NULL,
      delivery_type TEXT NOT NULL,
      delivery_address_json TEXT NOT NULL,
      pickup_centre TEXT DEFAULT NULL,
      delivery_eta TEXT NOT NULL,
      delivery_partner_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS booking_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      dress_id INTEGER NOT NULL,
      dress_name TEXT NOT NULL,
      dress_image TEXT NOT NULL,
      size TEXT NOT NULL,
      color TEXT NOT NULL,
      event_date TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      duration_days INTEGER NOT NULL,
      rental_price INTEGER NOT NULL,
      security_deposit INTEGER NOT NULL,
      custom_measurements_json TEXT DEFAULT '{}',
      styling_addons_json TEXT DEFAULT '[]',
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
      FOREIGN KEY (dress_id) REFERENCES dresses(id)
    );

    CREATE TABLE IF NOT EXISTS returns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL UNIQUE,
      booking_code TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      return_mode TEXT NOT NULL DEFAULT 'HOME_PICKUP',
      pickup_date TEXT NOT NULL,
      pickup_slot TEXT NOT NULL,
      collection_centre TEXT DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'SCHEDULED',
      late_days INTEGER NOT NULL DEFAULT 0,
      late_fee INTEGER NOT NULL DEFAULT 0,
      damage_fee INTEGER NOT NULL DEFAULT 0,
      condition_notes TEXT DEFAULT 'Pending boutique quality inspection',
      refund_amount INTEGER NOT NULL DEFAULT 0,
      refund_status TEXT NOT NULL DEFAULT 'PENDING',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dress_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      booking_id INTEGER DEFAULT NULL,
      rating_overall INTEGER NOT NULL,
      rating_quality INTEGER NOT NULL,
      rating_fit INTEGER NOT NULL,
      rating_delivery INTEGER NOT NULL,
      comment TEXT NOT NULL,
      photo_url TEXT DEFAULT NULL,
      photo_consent INTEGER NOT NULL DEFAULT 0,
      verified_rental INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (dress_id) REFERENCES dresses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      discount_type TEXT NOT NULL,
      discount_value INTEGER NOT NULL,
      max_discount INTEGER NOT NULL DEFAULT 15000,
      min_order INTEGER NOT NULL DEFAULT 0,
      tag TEXT NOT NULL DEFAULT 'WEDDING_SEASON',
      valid_until TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS delivery_zones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pincode TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL,
      area TEXT NOT NULL,
      hub_name TEXT NOT NULL,
      express_30min_supported INTEGER NOT NULL DEFAULT 0,
      partner_available INTEGER NOT NULL DEFAULT 0,
      same_day_supported INTEGER NOT NULL DEFAULT 1,
      standard_days INTEGER NOT NULL DEFAULT 2,
      express_fee INTEGER NOT NULL DEFAULT 499,
      same_day_fee INTEGER NOT NULL DEFAULT 249,
      scheduled_fee INTEGER NOT NULL DEFAULT 0,
      lat REAL NOT NULL,
      lng REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collection_centres (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      pincode TEXT NOT NULL,
      hours TEXT NOT NULL,
      phone TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      trial_rooms_available INTEGER NOT NULL DEFAULT 4
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      dress_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, dress_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (dress_id) REFERENCES dresses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT NOT NULL UNIQUE,
      user_id INTEGER DEFAULT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      category TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN',
      admin_reply TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wedding_checklist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      occasion TEXT NOT NULL,
      due_date TEXT DEFAULT '',
      completed INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  const dressCols = (await db.all('PRAGMA table_info(dresses)')).map((c) => c.name);
  if (!dressCols.includes('is_active')) {
    await db.exec('ALTER TABLE dresses ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;');
  }
  if (!dressCols.includes('gender')) {
    await db.exec("ALTER TABLE dresses ADD COLUMN gender TEXT NOT NULL DEFAULT 'women';");
    await db.exec("UPDATE dresses SET gender = 'men' WHERE category_slug = 'mens-wedding-wear';");
  }

  await db.exec(`
    CREATE INDEX IF NOT EXISTS idx_dresses_cat_active ON dresses(category_slug, is_active);
    CREATE INDEX IF NOT EXISTS idx_booking_items_avail ON booking_items(dress_id, size, start_date, end_date);
    CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_bookings_code ON bookings(booking_code);
    CREATE INDEX IF NOT EXISTS idx_reviews_dress ON reviews(dress_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlist(user_id);
    CREATE INDEX IF NOT EXISTS idx_returns_user ON returns(user_id);
  `);

  await seedInitialData();
}

async function seedInitialData() {
  const adminUser = await db.get("SELECT id FROM users WHERE email = 'admin@noorandzari.in'");
  let brideUser = await db.get("SELECT id FROM users WHERE email = 'meera@example.com'");

  if (!adminUser || !brideUser) {
    const userSql = `
      INSERT OR IGNORE INTO users (name, email, phone, password_hash, role, loyalty_points, referral_code, membership_tier)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const adminHash = bcrypt.hashSync('Admin@Noor2026', 10);
    const brideHash = bcrypt.hashSync('Bride@2026', 10);
    await db.run(userSql, 'Ananya Atelier Admin', 'admin@noorandzari.in', '+91 98110 00100', adminHash, 'admin', 0, 'NOORADMIN', 'Atelier');
    await db.run(userSql, 'Meera Kapoor', 'meera@example.com', '+91 98201 44512', brideHash, 'customer', 850, 'MEERA2500', 'Royal Gold');
    brideUser = await db.get("SELECT id FROM users WHERE email = 'meera@example.com'");
  }

  if (brideUser) {
    const addrCount = (await db.get('SELECT COUNT(*) as c FROM user_addresses WHERE user_id = ?', brideUser.id)).c;
    if (addrCount === 0) {
      await db.run(
        `INSERT INTO user_addresses (user_id, label, full_name, phone, line1, line2, city, state, pincode, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        brideUser.id, 'Home (South Delhi)', 'Meera Kapoor', '+91 98201 44512', 'B-42, Defence Colony', 'Near Main Market', 'New Delhi', 'Delhi', '110024', 1
      );
    }

    const measCount = (await db.get('SELECT COUNT(*) as c FROM user_measurements WHERE user_id = ?', brideUser.id)).c;
    if (measCount === 0) {
      await db.run(
        `INSERT OR IGNORE INTO user_measurements (user_id, bust, waist, hip, shoulder, height_cm, dress_length, recommended_size, fit_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        brideUser.id, 35, 28, 38, 14.5, 165, 'Floor Length (58 in)', 'M', 'Prefer slightly tailored waist with 1-inch blouse margin.'
      );
    }

    const chkCount = (await db.get('SELECT COUNT(*) as c FROM wedding_checklist WHERE user_id = ?', brideUser.id)).c;
    if (chkCount === 0) {
      const chkSql = 'INSERT INTO wedding_checklist (user_id, title, occasion, due_date, completed) VALUES (?, ?, ?, ?, ?)';
      await db.run(chkSql, brideUser.id, 'Book Bridal Lehenga & Trial Fitting', 'Wedding Ceremony', '2026-12-10', 1);
      await db.run(chkSql, brideUser.id, 'Reserve Haldi & Mehndi Outfits', 'Pre-Wedding', '2026-12-14', 0);
      await db.run(chkSql, brideUser.id, 'Add Kundan Polki Jewellery & Bridal MUA', 'Complete Your Look', '2026-12-18', 0);
    }
  }

  const catCount = (await db.get('SELECT COUNT(*) as c FROM categories')).c;
  if (catCount === 0) {
    const categories = [
      ['bridal-lehenga', 'Bridal Lehenga', 'Heirloom Zardozi & Silk', 'Hand-embroidered bridal lehengas crafted by India’s premier couture houses.', '/images/dress-bridal-lehenga-1.jpg', 1, 1],
      ['wedding-gowns', 'Wedding Gowns', 'Cathedral Ivory & Lace', 'Sculpted bridal gowns with pearl corsetry and flowing cathedral trains.', '/images/dress-wedding-gown-1.jpg', 2, 1],
      ['reception-dresses', 'Reception Dresses', 'Evening Glamour & Velvet', 'Regal burgundy, champagne, and metallic silhouettes for grand receptions.', '/images/dress-reception-1.jpg', 3, 1],
      ['engagement-outfits', 'Engagement Outfits', 'Pastel Romance & Crystal', 'Rose-blush and champagne crystal lehengas made for ring ceremonies.', '/images/dress-engagement-1.jpg', 4, 0],
      ['mehndi-outfits', 'Mehndi Outfits', 'Vibrant Mirror & Gotta', 'Playful emerald, lime, and botanical embroidered lehengas for sunlit celebrations.', '/images/dress-mehndi-1.jpg', 5, 0],
      ['haldi-outfits', 'Haldi Outfits', 'Sunlit Marigold Organza', 'Featherlight floral organza sets designed for joyful morning rituals.', '/images/dress-haldi-1.jpg', 6, 0],
      ['sangeet-dresses', 'Sangeet Dresses', 'Shimmer & Cape Couture', 'Movement-ready sequined lehengas and draped capes built for dance floors.', '/images/dress-sangeet-1.jpg', 7, 0],
      ['party-wear', 'Party Wear', 'Cocktail & Black-Tie', 'Sleek designer evening gowns for cocktail soirées and bridesmaid glamour.', '/images/dress-party-1.jpg', 8, 0],
      ['designer-sarees', 'Designer Sarees', 'Banarasi Tissue & Pre-Draped', 'Heirloom silk weaves and modern pre-draped couture sarees.', '/images/dress-saree-1.jpg', 9, 0],
      ['indo-western-dresses', 'Indo-Western Dresses', 'Draped Capes & Shararas', 'Contemporary fusion silhouettes blending Indian craft with architectural tailoring.', '/images/dress-indowestern-1.jpg', 10, 0],
      ['mens-wedding-wear', "Men's Wedding Wear", 'Royal Sherwanis & Bandhgalas', 'Tailored raw silk sherwanis and coordinate groom ensembles for couple matching.', '/images/dress-mens-1.jpg', 11, 0],
    ];
    for (const c of categories) {
      await db.run('INSERT OR IGNORE INTO categories (slug, name, tagline, description, image_url, sort_order, is_bridal) VALUES (?, ?, ?, ?, ?, ?, ?)', ...c);
    }
  }

  const dressCount = (await db.get('SELECT COUNT(*) as c FROM dresses')).c;
  if (dressCount === 0) {
    const dressSql = `
      INSERT OR IGNORE INTO dresses (
        slug, name, designer, category_slug, occasion,
        original_price, rental_price_3day, rental_price_5day, rental_price_7day, security_deposit,
        sizes_json, size_stock_json, colors_json, fabric, embroidery, description,
        images_json, view_360_json, rating_avg, review_count,
        is_featured, is_trending, is_bestseller, express_hub_pincodes_json,
        matching_partner_dress_id, matching_jewellery_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const dresses = [
      {
        slug: 'maharani-zardozi-crimson-lehenga',
        name: 'Maharani Zardozi Crimson Bridal Lehenga',
        designer: 'Sabyasachi Heritage Edit',
        category_slug: 'bridal-lehenga',
        occasion: 'Wedding Ceremony',
        original_price: 425000,
        rental_price_3day: 24999,
        rental_price_5day: 32999,
        rental_price_7day: 39999,
        security_deposit: 15000,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        stock: { XS: 1, S: 2, M: 2, L: 2, XL: 1 },
        colors: ['Burgundy Crimson', 'Champagne Gold'],
        fabric: 'Pure Katan Silk & Organza Veil',
        embroidery: 'Handcrafted Dabka, Antique Zardozi, Nakshi & Semi-Precious Sequins (1,400 artisan hours)',
        description: 'An heirloom crimson-burgundy bridal lehenga adorned with architectural Mughal floral motifs in antique champagne zardozi. Comes with double silk-organza dupattas and custom blouse margin tailoring.',
        images: ['/images/dress-bridal-lehenga-1.jpg', '/images/dress-bridal-lehenga-2.jpg', '/images/makeup-bridal.jpg'],
        view360: [
          { angle: 'Front Silhouette', image: '/images/dress-bridal-lehenga-1.jpg', note: 'Full 32-kali flare with scalloped zardozi hem' },
          { angle: 'Veil & Dupatta Drape', image: '/images/makeup-bridal.jpg', note: 'Double organza veil with kirandori edging' },
          { angle: 'Detail & Sister Shade', image: '/images/dress-bridal-lehenga-2.jpg', note: 'Intricate hand-knotted resham & dabka close-up' }
        ],
        rating_avg: 4.9,
        review_count: 28,
        is_featured: 1,
        is_trending: 1,
        is_bestseller: 1,
        express_hubs: ['110024', '110001', '400001', '400050', '560001'],
        matching_partner_dress_id: 13,
        jewellery: ['Royal Jadau Kundan Choker Set', 'Baroque Pearl Mathapatti & Kaleere']
      },
      {
        slug: 'noor-ivory-chikankari-bridal-lehenga',
        name: 'Noor Ivory & Rose-Gold Chikankari Lehenga',
        designer: 'Manish Malhotra Couture Vault',
        category_slug: 'bridal-lehenga',
        occasion: 'Day Wedding',
        original_price: 380000,
        rental_price_3day: 21999,
        rental_price_5day: 28999,
        rental_price_7day: 34999,
        security_deposit: 12000,
        sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        stock: { XS: 1, S: 2, M: 3, L: 2, XL: 1, XXL: 1 },
        colors: ['Ivory White', 'Rose Gold', 'Champagne'],
        fabric: 'Handloom Mulberry Silk & Tulle',
        embroidery: 'Lucknowi Chikankari, Badla Mukesh & Freshwater Pearl Tassels',
        description: 'Dreamy ivory and soft champagne lehenga designed for sunlit heritage palace weddings. Lightweight 18-panel drape lets you move effortlessly from pheras to portraits.',
        images: ['/images/dress-bridal-lehenga-2.jpg', '/images/dress-bridal-lehenga-1.jpg'],
        view360: [
          { angle: 'Front Silhouette', image: '/images/dress-bridal-lehenga-2.jpg', note: 'Ivory pearl bodice with rose-gold mukesh' },
          { angle: 'Full Flare View', image: '/images/dress-bridal-lehenga-2.jpg', note: '360-degree panelled tulle can-can' }
        ],
        rating_avg: 4.9,
        review_count: 19,
        is_featured: 1,
        is_trending: 1,
        is_bestseller: 1,
        express_hubs: ['110024', '400050', '560001'],
        matching_partner_dress_id: 13,
        jewellery: ['Rose-Gold Polki Passa & Chandbalis', 'Ivory Pearl Haathphool']
      },
      {
        slug: 'celeste-pearl-cathedral-wedding-gown',
        name: 'Celeste Pearl Cathedral Wedding Gown',
        designer: 'Gaurav Gupta & Atelier White',
        category_slug: 'wedding-gowns',
        occasion: 'White Wedding',
        original_price: 295000,
        rental_price_3day: 17999,
        rental_price_5day: 23499,
        rental_price_7day: 27999,
        security_deposit: 10000,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        stock: { XS: 1, S: 2, M: 2, L: 1, XL: 1 },
        colors: ['Ivory White', 'Champagne Pearl'],
        fabric: 'French Chantilly Lace & Silk Mikado',
        embroidery: '3D Hand-Sewn Seed Pearls & Swarovski Crystal Corsetry',
        description: 'Architectural sweetheart corset gown cascading into a detachable 7-foot cathedral train. Tailored internal boning ensures a sculpted couture silhouette without altering the garment.',
        images: ['/images/dress-wedding-gown-1.jpg', '/images/dress-party-1.jpg'],
        view360: [
          { angle: 'Front Corset', image: '/images/dress-wedding-gown-1.jpg', note: 'Chantilly lace & pearl bodice' },
          { angle: 'Cathedral Train', image: '/images/dress-wedding-gown-1.jpg', note: 'Detachable 7-foot silk mikado train' }
        ],
        rating_avg: 4.8,
        review_count: 14,
        is_featured: 1,
        is_trending: 0,
        is_bestseller: 1,
        express_hubs: ['400001', '400050', '560001'],
        matching_partner_dress_id: 13,
        jewellery: ['Solitaire Tennis Necklace', 'Cathedral Pearl Hair Comb']
      },
      {
        slug: 'begum-burgundy-velvet-reception-gown',
        name: 'Begum Burgundy Velvet Reception Gown',
        designer: 'Tarun Tahiliani Luxe',
        category_slug: 'reception-dresses',
        occasion: 'Reception',
        original_price: 260000,
        rental_price_3day: 14999,
        rental_price_5day: 19499,
        rental_price_7day: 23999,
        security_deposit: 9000,
        sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        stock: { XS: 1, S: 2, M: 2, L: 2, XL: 1, XXL: 1 },
        colors: ['Burgundy', 'Wine Gold'],
        fabric: 'Micro Silk Velvet & Italian Net',
        embroidery: 'Champagne Crystal Kasab & Draped Metallic Bodice',
        description: 'Sumptuous deep burgundy velvet sculpted gown with cascading champagne crystal draping. Crafted for candlelight receptions and grand ballroom entrances.',
        images: ['/images/dress-reception-1.jpg', '/images/dress-bridal-lehenga-1.jpg'],
        view360: [
          { angle: 'Front Drape', image: '/images/dress-reception-1.jpg', note: 'Asymmetric crystal-draped shoulder' },
          { angle: 'Evening Shimmer', image: '/images/dress-reception-1.jpg', note: 'Micro silk velvet light catch' }
        ],
        rating_avg: 4.9,
        review_count: 22,
        is_featured: 1,
        is_trending: 1,
        is_bestseller: 1,
        express_hubs: ['110024', '110001', '400050'],
        matching_partner_dress_id: 13,
        jewellery: ['Champagne Diamond Drop Earrings', 'Burgundy Velvet Clutch']
      },
      {
        slug: 'gulab-rose-crystal-engagement-lehenga',
        name: 'Gulab Rose-Pink Crystal Engagement Lehenga',
        designer: 'Anita Dongre Studio',
        category_slug: 'engagement-outfits',
        occasion: 'Engagement',
        original_price: 195000,
        rental_price_3day: 11499,
        rental_price_5day: 14999,
        rental_price_7day: 18499,
        security_deposit: 7500,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        stock: { XS: 1, S: 2, M: 2, L: 2, XL: 1 },
        colors: ['Rose Pink', 'Champagne'],
        fabric: 'Pure Silk Organza & Raw Silk',
        embroidery: 'Cutdana, Rose-Tinted Sequins & Delicate Gota Borders',
        description: 'Soft rose-blush engagement lehenga shimmering with hand-stitched cutdana florals. Pairs effortlessly with diamond or morganite jewellery.',
        images: ['/images/dress-engagement-1.jpg', '/images/dress-sangeet-1.jpg'],
        view360: [{ angle: 'Front View', image: '/images/dress-engagement-1.jpg', note: 'Rose organza flare with crystal blouse' }],
        rating_avg: 4.8,
        review_count: 17,
        is_featured: 1,
        is_trending: 1,
        is_bestseller: 0,
        express_hubs: ['110024', '400001', '400050'],
        matching_partner_dress_id: null,
        jewellery: ['Morganite & Diamond Choker', 'Rose Pearl Bracelet']
      },
      {
        slug: 'bagh-emerald-mirror-mehndi-lehenga',
        name: 'Bagh Emerald Mirror-Work Mehndi Lehenga',
        designer: 'Abhinav Mishra Edit',
        category_slug: 'mehndi-outfits',
        occasion: 'Mehndi',
        original_price: 145000,
        rental_price_3day: 7999,
        rental_price_5day: 10499,
        rental_price_7day: 12999,
        security_deposit: 5000,
        sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        stock: { XS: 2, S: 2, M: 3, L: 2, XL: 1, XXL: 1 },
        colors: ['Emerald Green', 'Pistachio Gold'],
        fabric: 'Chanderi Silk & Georgette',
        embroidery: 'Real Sheesha Mirror-Work & Resham Botanical Motifs',
        description: 'Vibrant emerald and pistachio mehndi lehenga studded with real glass mirrors that catch afternoon garden sunlight. Breathable lining for carefree celebrations.',
        images: ['/images/dress-mehndi-1.jpg'],
        view360: [{ angle: 'Front View', image: '/images/dress-mehndi-1.jpg', note: 'Real mirror-work border & backless tie choli' }],
        rating_avg: 4.7,
        review_count: 15,
        is_featured: 0,
        is_trending: 1,
        is_bestseller: 0,
        express_hubs: ['110024', '110001', '560001'],
        matching_partner_dress_id: null,
        jewellery: ['Fresh Floral Gota Haathphool', 'Meenakari Jhumkas']
      },
      {
        slug: 'kesar-marigold-organza-haldi-set',
        name: 'Kesar Marigold Organza Floral Haldi Lehenga',
        designer: 'Papa Don’t Preach Atelier',
        category_slug: 'haldi-outfits',
        occasion: 'Haldi',
        original_price: 98000,
        rental_price_3day: 5499,
        rental_price_5day: 7299,
        rental_price_7day: 8999,
        security_deposit: 4000,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        stock: { XS: 2, S: 3, M: 3, L: 2, XL: 1 },
        colors: ['Marigold Yellow', 'Ivory'],
        fabric: 'Featherlight Silk Organza',
        embroidery: 'Hand-Painted Marigold Florals & Gota Patti Scallops',
        description: 'Sunlit marigold-mustard organza lehenga designed specially for Haldi mornings—stain-resistant silk-blend underskirt and easy-drape dupatta.',
        images: ['/images/dress-haldi-1.jpg'],
        view360: [{ angle: 'Front View', image: '/images/dress-haldi-1.jpg', note: 'Scalloped gota patti hemline' }],
        rating_avg: 4.8,
        review_count: 12,
        is_featured: 0,
        is_trending: 0,
        is_bestseller: 1,
        express_hubs: ['110024', '400050'],
        matching_partner_dress_id: null,
        jewellery: ['Shell & Pearl Cowrie Maang Tikka', 'Marigold Floral Kaleere']
      },
      {
        slug: 'sitara-champagne-shimmer-sangeet-lehenga',
        name: 'Sitara Champagne Shimmer Sangeet Cape Lehenga',
        designer: 'Seema Gujral Couture',
        category_slug: 'sangeet-dresses',
        occasion: 'Sangeet',
        original_price: 185000,
        rental_price_3day: 10999,
        rental_price_5day: 13999,
        rental_price_7day: 16999,
        security_deposit: 7000,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        stock: { XS: 1, S: 2, M: 2, L: 2, XL: 1 },
        colors: ['Champagne Gold', 'Rose Shimmer'],
        fabric: 'Metallic Tulle & Crepe Silk',
        embroidery: 'Ombré Micro-Sequins, Bugle Beads & Sheer Feather Cape',
        description: 'Built for unforgettable sangeet performances. Features a weight-balanced sequin skirt with a flowing sheer cape that eliminates dupatta pinning worries.',
        images: ['/images/dress-sangeet-1.jpg', '/images/dress-engagement-1.jpg'],
        view360: [{ angle: 'Front View', image: '/images/dress-sangeet-1.jpg', note: 'Draped shimmer cape & corset choli' }],
        rating_avg: 4.9,
        review_count: 21,
        is_featured: 1,
        is_trending: 1,
        is_bestseller: 1,
        express_hubs: ['110024', '400001', '400050', '560001'],
        matching_partner_dress_id: null,
        jewellery: ['Crystal Tassel Earrings', 'Champagne Metallic Heels']
      },
      {
        slug: 'kanchi-banarasi-tissue-saree',
        name: 'Kanchi Banarasi Gold Tissue & Rose Saree',
        designer: 'Raw Mango Heritage',
        category_slug: 'designer-sarees',
        occasion: 'Wedding Ceremony',
        original_price: 165000,
        rental_price_3day: 8499,
        rental_price_5day: 11299,
        rental_price_7day: 13999,
        security_deposit: 6000,
        sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        stock: { XS: 2, S: 2, M: 3, L: 2, XL: 2, XXL: 1 },
        colors: ['Champagne Gold', 'Dusty Rose'],
        fabric: 'Pure Katan Silk & Real Zari Tissue',
        embroidery: 'Handwoven Kadwa Jangla Motifs & Zari Pallu',
        description: 'Regal handwoven Banarasi tissue saree paired with a tailored dusty rose raw silk blouse (available in XS–XXL). Includes optional pre-pleated easy-drape prep.',
        images: ['/images/dress-saree-1.jpg'],
        view360: [{ angle: 'Pallu & Drape', image: '/images/dress-saree-1.jpg', note: 'Lustrous real-zari weave' }],
        rating_avg: 4.9,
        review_count: 16,
        is_featured: 0,
        is_trending: 1,
        is_bestseller: 0,
        express_hubs: ['110024', '400050', '560001'],
        matching_partner_dress_id: 13,
        jewellery: ['South Sea Pearl Rani Haar', 'Gold Temple Jhumkas']
      },
      {
        slug: 'aria-ivory-draped-indowestern-cape',
        name: 'Aria Ivory Pearl Draped Indo-Western Cape Set',
        designer: 'Ridhi Mehra Atelier',
        category_slug: 'indo-western-dresses',
        occasion: 'Cocktail',
        original_price: 128000,
        rental_price_3day: 6999,
        rental_price_5day: 8999,
        rental_price_7day: 11299,
        security_deposit: 5000,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        stock: { XS: 1, S: 2, M: 2, L: 2, XL: 1 },
        colors: ['Ivory', 'Champagne'],
        fabric: 'Silk Crepe & Georgette',
        embroidery: 'Pearl Shoulder Epaulettes & Cutdana Belted Waist',
        description: 'Modern fusion silhouette featuring pleated palazzo shararas, an embroidered bustier, and a sweeping pearl-bordered floor-length cape.',
        images: ['/images/dress-indowestern-1.jpg'],
        view360: [{ angle: 'Front Drape', image: '/images/dress-indowestern-1.jpg', note: 'Belted cape & sharara flare' }],
        rating_avg: 4.8,
        review_count: 11,
        is_featured: 0,
        is_trending: 0,
        is_bestseller: 0,
        express_hubs: ['110024', '400001'],
        matching_partner_dress_id: null,
        jewellery: ['Sculptural Pearl Ear Cuffs', 'Ivory Potli Bag']
      },
      {
        slug: 'aurora-mauve-cocktail-evening-gown',
        name: 'Aurora Dusty Mauve Beaded Cocktail Gown',
        designer: 'Falguni Shane Peacock Edit',
        category_slug: 'party-wear',
        occasion: 'Cocktail',
        original_price: 155000,
        rental_price_3day: 8999,
        rental_price_5day: 11499,
        rental_price_7day: 14499,
        security_deposit: 6000,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        stock: { XS: 1, S: 2, M: 2, L: 1, XL: 1 },
        colors: ['Dusty Mauve', 'Silver Champagne'],
        fabric: 'Sheer Illusion Tulle & Satin Lining',
        embroidery: 'Hand-Beaded Crystals & Feather-Light Trailing Hem',
        description: 'Red-carpet worthy dusty mauve cocktail gown tailored for engagement after-parties, bridesmaids, and black-tie wedding soirées.',
        images: ['/images/dress-party-1.jpg'],
        view360: [{ angle: 'Front Silhouette', image: '/images/dress-party-1.jpg', note: 'Beaded sheer sleeve & fluid slit' }],
        rating_avg: 4.7,
        review_count: 9,
        is_featured: 0,
        is_trending: 1,
        is_bestseller: 0,
        express_hubs: ['400050', '560001'],
        matching_partner_dress_id: null,
        jewellery: ['Art-Deco Crystal Drop Earrings', 'Silver Box Clutch']
      },
      {
        slug: 'zoya-blush-velvet-lehenga-edition',
        name: 'Zoya Rose-Burgundy Heritage Velvet Lehenga',
        designer: 'Ritu Kumar Couture',
        category_slug: 'reception-dresses',
        occasion: 'Reception',
        original_price: 235000,
        rental_price_3day: 13499,
        rental_price_5day: 17499,
        rental_price_7day: 21499,
        security_deposit: 8500,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        stock: { S: 2, M: 2, L: 2, XL: 1, XXL: 1 },
        colors: ['Burgundy', 'Rose Pink'],
        fabric: 'Pure Silk Velvet & Tissue',
        embroidery: 'Aari Tilla & Antique Gold Gota Work',
        description: 'Regal reception lehenga combining deep wine velvet with luminous rose-gold borders for an opulent winter wedding look.',
        images: ['/images/dress-reception-1.jpg', '/images/dress-engagement-1.jpg'],
        view360: [{ angle: 'Front View', image: '/images/dress-reception-1.jpg', note: 'Rich winter velvet drape' }],
        rating_avg: 4.8,
        review_count: 13,
        is_featured: 0,
        is_trending: 0,
        is_bestseller: 0,
        express_hubs: ['110024', '110001'],
        matching_partner_dress_id: 13,
        jewellery: ['Antique Polki Necklace', 'Gold Kadas']
      },
      {
        slug: 'rajwada-ivory-silk-groom-sherwani',
        name: 'Rajwada Ivory Raw Silk Royal Groom Sherwani',
        designer: 'Raghavendra Rathore Atelier',
        category_slug: 'mens-wedding-wear',
        occasion: 'Wedding Ceremony',
        original_price: 210000,
        rental_price_3day: 12499,
        rental_price_5day: 15999,
        rental_price_7day: 19499,
        security_deposit: 8000,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        stock: { S: 1, M: 2, L: 2, XL: 2, XXL: 1 },
        colors: ['Ivory White', 'Champagne Gold'],
        fabric: 'Pure Mulberry Raw Silk',
        embroidery: 'Tonal Resham Threadwork & Antique Brass Buttons',
        description: 'Regal ivory groom sherwani crafted for seamless couple-matching with crimson, ivory, or burgundy bridal lehengas. Includes silk churidar, organza stole, and matching safa option.',
        images: ['/images/dress-mens-1.jpg'],
        view360: [{ angle: 'Front Tailored Fit', image: '/images/dress-mens-1.jpg', note: 'Structured bandhgala collar & tissue stole' }],
        rating_avg: 4.9,
        review_count: 18,
        is_featured: 1,
        is_trending: 1,
        is_bestseller: 1,
        express_hubs: ['110024', '110001', '400050', '560001'],
        matching_partner_dress_id: 1,
        jewellery: ['Emerald & Pearl Groom Sarpech', 'Layered Pearl Kantha'],
        gender: 'men'
      }
    ];

    for (const d of dresses) {
      await db.run(
        dressSql,
        d.slug, d.name, d.designer, d.category_slug, d.occasion,
        d.original_price, d.rental_price_3day, d.rental_price_5day, d.rental_price_7day, d.security_deposit,
        JSON.stringify(d.sizes), JSON.stringify(d.stock), JSON.stringify(d.colors),
        d.fabric, d.embroidery, d.description,
        JSON.stringify(d.images), JSON.stringify(d.view360),
        d.rating_avg, d.review_count,
        d.is_featured, d.is_trending, d.is_bestseller,
        JSON.stringify(d.express_hubs), d.matching_partner_dress_id, JSON.stringify(d.jewellery)
      );
      if (d.gender === 'men') {
        await db.run("UPDATE dresses SET gender = 'men' WHERE slug = ?", d.slug);
      }
    }
  }

  // Ensure 10 distinct Men's Wedding Wear styles exist with unique imagery even on already-seeded cloud DBs
  const extraMensOutfits = [
    {
      slug: 'sultan-burgundy-velvet-sangeet-sherwani',
      name: 'Sultan Burgundy Velvet Indo-Western Sherwani',
      designer: 'Tarun Tahiliani Men',
      category_slug: 'mens-wedding-wear',
      occasion: 'Sangeet',
      original_price: 185000,
      rental_price_3day: 10999,
      rental_price_5day: 13999,
      rental_price_7day: 16999,
      security_deposit: 7000,
      sizes: ['S', 'M', 'L', 'XL'],
      stock: { S: 1, M: 2, L: 2, XL: 1 },
      colors: ['Burgundy', 'Champagne Gold'],
      fabric: 'Silk Velvet & Crepe',
      embroidery: 'Subtle Geometric Tilla & Antique Metal Buttons',
      description: 'Opulent burgundy velvet open-front Indo-Western sherwani with draped kurta and tailored churidar for Sangeet and Cocktail evenings.',
      images: ['/images/dress-mens-2.jpg'],
      view360: [{ angle: 'Front Silhouette', image: '/images/dress-mens-2.jpg', note: 'Velvet asymmetrical drape' }],
      rating_avg: 4.9,
      review_count: 14,
      is_featured: 1,
      is_trending: 1,
      is_bestseller: 0,
      express_hubs: ['110024', '110001', '400050'],
      matching_partner_dress_id: 1,
      jewellery: ['Layered Pearl Kantha', 'Burgundy Velvet Pocket Square'],
      gender: 'men'
    },
    {
      slug: 'nawab-champagne-jodhpuri-bandhgala',
      name: 'Nawab Champagne Gold Jodhpuri Bandhgala Set',
      designer: 'Sabyasachi Groom Edit',
      category_slug: 'mens-wedding-wear',
      occasion: 'Reception',
      original_price: 165000,
      rental_price_3day: 9999,
      rental_price_5day: 12999,
      rental_price_7day: 15999,
      security_deposit: 6000,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      stock: { S: 1, M: 2, L: 2, XL: 2, XXL: 1 },
      colors: ['Champagne Gold', 'Ivory'],
      fabric: 'Matka Raw Silk',
      embroidery: 'Handcrafted Antique Zari Collar & Pocket Square',
      description: 'Tailored Champagne Jodhpuri bandhgala jacket paired with ivory silk trousers—ideal for Receptions, Sangeet nights, and Engagement ceremonies.',
      images: ['/images/dress-mens-3.jpg'],
      view360: [{ angle: 'Front Tailored Fit', image: '/images/dress-mens-3.jpg', note: 'Sharp Jodhpuri shoulder cut' }],
      rating_avg: 4.8,
      review_count: 11,
      is_featured: 0,
      is_trending: 1,
      is_bestseller: 0,
      express_hubs: ['110024', '400050', '560001'],
      matching_partner_dress_id: 4,
      jewellery: ['Antique Gold Brooch & Cufflinks'],
      gender: 'men'
    },
    {
      slug: 'shahi-emerald-nehru-jacket-kurta',
      name: 'Shahi Emerald Silk Kurta & Zari Nehru Jacket',
      designer: 'Anita Dongre Men',
      category_slug: 'mens-wedding-wear',
      occasion: 'Mehndi',
      original_price: 115000,
      rental_price_3day: 6999,
      rental_price_5day: 8999,
      rental_price_7day: 11299,
      security_deposit: 4500,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      stock: { S: 2, M: 3, L: 2, XL: 2, XXL: 1 },
      colors: ['Emerald Green', 'Antique Gold'],
      fabric: 'Pure Chanderi Raw Silk',
      embroidery: 'Botanical Resham & Antique Zari Waistcoat Motifs',
      description: 'Vibrant emerald green raw silk kurta layered under an heirloom gold-embroidered Nehru bundi jacket—perfect for sunlit garden Mehndi celebrations.',
      images: ['/images/dress-mens-4.jpg'],
      view360: [{ angle: 'Front Waistcoat View', image: '/images/dress-mens-4.jpg', note: 'Hand-embroidered resham Nehru collar' }],
      rating_avg: 4.8,
      review_count: 15,
      is_featured: 0,
      is_trending: 1,
      is_bestseller: 1,
      express_hubs: ['110024', '400050', '560001'],
      matching_partner_dress_id: 6,
      jewellery: ['Antique Brass Kurta Buttons', 'Emerald Pocket Square'],
      gender: 'men'
    },
    {
      slug: 'kesar-marigold-chikankari-haldi-kurta',
      name: 'Kesar Marigold Lucknowi Chikankari Haldi Kurta Set',
      designer: 'Manish Malhotra Men',
      category_slug: 'mens-wedding-wear',
      occasion: 'Haldi',
      original_price: 88000,
      rental_price_3day: 4999,
      rental_price_5day: 6499,
      rental_price_7day: 7999,
      security_deposit: 3500,
      sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      stock: { XS: 1, S: 2, M: 3, L: 3, XL: 2, XXL: 1 },
      colors: ['Marigold Yellow', 'Ivory'],
      fabric: 'Mulberry Silk & Cotton-Organza Stole',
      embroidery: 'Hand-Worked Lucknowi Chikankari & Tonal Mukaish',
      description: 'Breezy marigold yellow chikankari kurta paired with crisp ivory churidar and sheer cream organza stole for morning Haldi rituals.',
      images: ['/images/dress-mens-5.jpg'],
      view360: [{ angle: 'Front Kurta Drape', image: '/images/dress-mens-5.jpg', note: 'Breathable handworked chikankari' }],
      rating_avg: 4.9,
      review_count: 19,
      is_featured: 0,
      is_trending: 1,
      is_bestseller: 1,
      express_hubs: ['110024', '110001', '400050'],
      matching_partner_dress_id: 7,
      jewellery: ['Ivory Pearl Kurta Studs'],
      gender: 'men'
    },
    {
      slug: 'zafar-midnight-black-zardozi-tuxedo',
      name: 'Zafar Midnight Black & Gold Zardozi Tuxedo Bandhgala',
      designer: 'Gaurav Gupta Couture',
      category_slug: 'mens-wedding-wear',
      occasion: 'Cocktail',
      original_price: 195000,
      rental_price_3day: 11499,
      rental_price_5day: 14999,
      rental_price_7day: 17999,
      security_deposit: 7500,
      sizes: ['S', 'M', 'L', 'XL'],
      stock: { S: 1, M: 2, L: 2, XL: 1 },
      colors: ['Midnight Black', 'Champagne Gold'],
      fabric: 'Italian Silk Velvet & Wool-Silk Blend',
      embroidery: 'Architectural Champagne Zardozi Lapel & Cuff Detailing',
      description: 'Red-carpet midnight black structured bandhgala tuxedo adorned with sculpted champagne gold zardozi—built for grand receptions and cocktail nights.',
      images: ['/images/dress-mens-6.jpg'],
      view360: [{ angle: 'Front Tuxedo Cut', image: '/images/dress-mens-6.jpg', note: 'Structured shoulder & zardozi lapel' }],
      rating_avg: 4.9,
      review_count: 16,
      is_featured: 1,
      is_trending: 1,
      is_bestseller: 1,
      express_hubs: ['110024', '400001', '400050', '560001'],
      matching_partner_dress_id: 11,
      jewellery: ['Onyx & Gold Cufflinks', 'Champagne Pocket Square'],
      gender: 'men'
    },
    {
      slug: 'aarav-dusty-rose-silk-achkan',
      name: 'Aarav Dusty Rose Pastel Silk Engagement Achkan',
      designer: 'Kunal Rawal Atelier',
      category_slug: 'mens-wedding-wear',
      occasion: 'Engagement',
      original_price: 155000,
      rental_price_3day: 9499,
      rental_price_5day: 12299,
      rental_price_7day: 14999,
      security_deposit: 6000,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      stock: { S: 1, M: 2, L: 2, XL: 2, XXL: 1 },
      colors: ['Rose Pink', 'Ivory White'],
      fabric: 'Pure Tissue Raw Silk',
      embroidery: 'Tonal Resham Threadwork & Freshwater Pearl Accents',
      description: 'Soft rose-blush pastel achkan sherwani crafted for romantic daytime ring ceremonies and couple-coordinated engagement portraits.',
      images: ['/images/dress-mens-7.jpg'],
      view360: [{ angle: 'Front Pastel Achkan', image: '/images/dress-mens-7.jpg', note: 'Minimalist pearl brooch & tonal placket' }],
      rating_avg: 4.8,
      review_count: 13,
      is_featured: 1,
      is_trending: 0,
      is_bestseller: 0,
      express_hubs: ['110024', '400050'],
      matching_partner_dress_id: 5,
      jewellery: ['Freshwater Pearl Achkan Brooch'],
      gender: 'men'
    },
    {
      slug: 'vihaan-royal-navy-sangeet-bandhgala',
      name: 'Vihaan Royal Navy Velvet Sangeet Bandhgala',
      designer: 'Seema Gujral Men',
      category_slug: 'mens-wedding-wear',
      occasion: 'Sangeet',
      original_price: 160000,
      rental_price_3day: 9999,
      rental_price_5day: 12999,
      rental_price_7day: 15499,
      security_deposit: 6500,
      sizes: ['S', 'M', 'L', 'XL'],
      stock: { S: 1, M: 2, L: 2, XL: 1 },
      colors: ['Midnight Navy', 'Silver Champagne'],
      fabric: 'Micro Silk Velvet & Satin Lining',
      embroidery: 'Asymmetric Geometric Cutdana & Metallic Shimmer',
      description: 'Deep midnight navy asymmetrical velvet bandhgala that catches evening stage lighting effortlessly for Sangeet dance performances.',
      images: ['/images/dress-mens-8.jpg'],
      view360: [{ angle: 'Front Asymmetrical Fit', image: '/images/dress-mens-8.jpg', note: 'Cutdana diagonal shimmer line' }],
      rating_avg: 4.8,
      review_count: 12,
      is_featured: 0,
      is_trending: 1,
      is_bestseller: 0,
      express_hubs: ['110024', '400001', '400050'],
      matching_partner_dress_id: 8,
      jewellery: ['Silver Crystal Lapel Pin'],
      gender: 'men'
    },
    {
      slug: 'kabir-sage-mirror-work-bundi-set',
      name: 'Kabir Sage Pistachio Mirror-Work Kurta & Bundi Set',
      designer: 'Abhinav Mishra Men',
      category_slug: 'mens-wedding-wear',
      occasion: 'Mehndi',
      original_price: 125000,
      rental_price_3day: 7999,
      rental_price_5day: 10299,
      rental_price_7day: 12499,
      security_deposit: 5000,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      stock: { S: 2, M: 2, L: 2, XL: 2, XXL: 1 },
      colors: ['Sage Pistachio', 'Ivory'],
      fabric: 'Handloom Chanderi Silk',
      embroidery: 'Real Sheesha Mirror-Work & Ivory Threadwork Bundi',
      description: 'Refreshing sage green silk kurta styled with a real mirror-work ivory waistcoat for effortless daytime festivities.',
      images: ['/images/dress-mens-9.jpg'],
      view360: [{ angle: 'Front Waistcoat View', image: '/images/dress-mens-9.jpg', note: 'Mirror-work festive waistcoat' }],
      rating_avg: 4.7,
      review_count: 10,
      is_featured: 0,
      is_trending: 1,
      is_bestseller: 0,
      express_hubs: ['110024', '560001'],
      matching_partner_dress_id: 6,
      jewellery: ['Pearl & Gold Kurta Buttons'],
      gender: 'men'
    },
    {
      slug: 'devraj-bronze-banarasi-groom-sherwani',
      name: 'Devraj Antique Bronze Banarasi Brocade Groom Sherwani',
      designer: 'Sabyasachi Heritage Edit',
      category_slug: 'mens-wedding-wear',
      occasion: 'Wedding Ceremony',
      original_price: 245000,
      rental_price_3day: 11999,
      rental_price_5day: 15499,
      rental_price_7day: 18999,
      security_deposit: 8500,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      stock: { S: 1, M: 2, L: 2, XL: 2, XXL: 1 },
      colors: ['Antique Bronze', 'Champagne Gold'],
      fabric: 'Handwoven Banarasi Katan Silk Brocade',
      embroidery: 'Real Zari Kadwa Weave & Dabka Collar Detailing',
      description: 'Majestic antique bronze Banarasi brocade groom sherwani complete with silk stole and layered emerald-pearl kantha option for royal pheras.',
      images: ['/images/dress-mens-10.jpg'],
      view360: [{ angle: 'Royal Groom Ensemble', image: '/images/dress-mens-10.jpg', note: 'Banarasi brocade & layered pearl kantha' }],
      rating_avg: 4.9,
      review_count: 21,
      is_featured: 1,
      is_trending: 1,
      is_bestseller: 1,
      express_hubs: ['110024', '110001', '400050', '560001'],
      matching_partner_dress_id: 1,
      jewellery: ['Royal Emerald & Pearl Kantha', 'Antique Gold Sarpech'],
      gender: 'men'
    }
  ];

  for (const m of extraMensOutfits) {
    await db.run(
      `INSERT OR IGNORE INTO dresses (
        slug, name, designer, category_slug, occasion,
        original_price, rental_price_3day, rental_price_5day, rental_price_7day, security_deposit,
        sizes_json, size_stock_json, colors_json, fabric, embroidery, description,
        images_json, view_360_json, rating_avg, review_count,
        is_featured, is_trending, is_bestseller, express_hub_pincodes_json,
        matching_partner_dress_id, matching_jewellery_json, gender
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      m.slug, m.name, m.designer, m.category_slug, m.occasion,
      m.original_price, m.rental_price_3day, m.rental_price_5day, m.rental_price_7day, m.security_deposit,
      JSON.stringify(m.sizes), JSON.stringify(m.stock), JSON.stringify(m.colors),
      m.fabric, m.embroidery, m.description,
      JSON.stringify(m.images), JSON.stringify(m.view360),
      m.rating_avg, m.review_count,
      m.is_featured, m.is_trending, m.is_bestseller,
      JSON.stringify(m.express_hubs), m.matching_partner_dress_id, JSON.stringify(m.jewellery), m.gender
    );
    // Ensure previously seeded Nawab/Sultan rows also receive their new distinct images
    await db.run(
      'UPDATE dresses SET images_json = ?, view_360_json = ? WHERE slug = ?',
      JSON.stringify(m.images),
      JSON.stringify(m.view360),
      m.slug
    );
  }

  // ── 10 Budget-Friendly Outfits (rental_price_3day <= 1999) ─────────────────
  const budgetOutfits = [
    {
      slug: 'budget-blush-georgette-anarkali',
      name: 'Blush Georgette Anarkali Suit',
      designer: 'FabAlley Studio',
      category_slug: 'anarkali-suits',
      occasion: 'Mehndi',
      original_price: 18000,
      rental_price_3day: 1299,
      rental_price_5day: 1699,
      rental_price_7day: 1999,
      security_deposit: 1500,
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      stock: { XS: 1, S: 2, M: 3, L: 2, XL: 1 },
      colors: ['Blush Pink', 'Ivory'],
      fabric: 'Georgette',
      embroidery: 'Embroidered Yoke & Flared Hem',
      description: 'Flowy blush georgette anarkali with embroidered yoke—perfect for Mehndi ceremonies and daytime sangeet. Includes matching dupatta.',
      images: ['/images/dress-womens-1.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-womens-1.jpg', note: 'Flared anarkali silhouette' }],
      rating_avg: 4.5,
      review_count: 32,
      is_featured: 0,
      is_trending: 1,
      is_bestseller: 0,
      express_hubs: ['110024', '400050'],
      matching_partner_dress_id: null,
      jewellery: ['Floral Jhumkas', 'Pastel Bangles'],
      gender: 'women'
    },
    {
      slug: 'budget-mint-crepe-salwar-kameez',
      name: 'Mint Green Crepe Salwar Kameez Set',
      designer: 'Libas Essentials',
      category_slug: 'salwar-kameez',
      occasion: 'Haldi',
      original_price: 12000,
      rental_price_3day: 999,
      rental_price_5day: 1299,
      rental_price_7day: 1599,
      security_deposit: 1000,
      sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      stock: { XS: 1, S: 2, M: 3, L: 2, XL: 1, XXL: 1 },
      colors: ['Mint Green', 'Lemon Yellow'],
      fabric: 'Crepe',
      embroidery: 'Printed Floral Borders',
      description: 'Cheerful mint-green crepe suit with printed floral borders—a fresh pick for Haldi and daytime family functions.',
      images: ['/images/dress-womens-2.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-womens-2.jpg', note: 'Straight-cut silhouette with floral dupatta' }],
      rating_avg: 4.3,
      review_count: 28,
      is_featured: 0,
      is_trending: 0,
      is_bestseller: 0,
      express_hubs: ['110024', '560001'],
      matching_partner_dress_id: null,
      jewellery: ['Silver Jhumkas', 'Floral Hairpin Set'],
      gender: 'women'
    },
    {
      slug: 'budget-coral-net-lehenga-choli',
      name: 'Coral Net Lehenga Choli',
      designer: 'Kalki Fashion Studio',
      category_slug: 'lehenga-cholis',
      occasion: 'Sangeet',
      original_price: 22000,
      rental_price_3day: 1799,
      rental_price_5day: 2299,
      rental_price_7day: 2799,
      security_deposit: 2000,
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      stock: { XS: 1, S: 2, M: 3, L: 2, XL: 1 },
      colors: ['Coral', 'Peach'],
      fabric: 'Net & Satin Inner',
      embroidery: 'Sequin & Thread Work Blouse',
      description: 'Vibrant coral net lehenga with sequin-work blouse and dupatta—a crowd-pleasing Sangeet and Reception outfit at a budget price.',
      images: ['/images/dress-womens-3.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-womens-3.jpg', note: 'Flared net lehenga with sequin blouse' }],
      rating_avg: 4.6,
      review_count: 41,
      is_featured: 1,
      is_trending: 1,
      is_bestseller: 0,
      express_hubs: ['110024', '400050', '560001'],
      matching_partner_dress_id: null,
      jewellery: ['Coral Mala', 'Gold Jhumkas'],
      gender: 'women'
    },
    {
      slug: 'budget-sky-blue-silk-kurta-palazzo',
      name: 'Sky Blue Silk Kurta & Palazzo Set',
      designer: 'W for Woman',
      category_slug: 'salwar-kameez',
      occasion: 'Engagement',
      original_price: 14000,
      rental_price_3day: 1099,
      rental_price_5day: 1399,
      rental_price_7day: 1699,
      security_deposit: 1200,
      sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      stock: { XS: 1, S: 2, M: 3, L: 2, XL: 1, XXL: 1 },
      colors: ['Sky Blue', 'Powder Blue'],
      fabric: 'Art Silk',
      embroidery: 'Block Print Yoke & Dupatta Border',
      description: 'Elegant sky-blue art silk kurta with matching wide-leg palazzo—a graceful choice for Engagement, Ring Ceremony, and family get-togethers.',
      images: ['/images/dress-womens-4.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-womens-4.jpg', note: 'Relaxed palazzo silhouette' }],
      rating_avg: 4.4,
      review_count: 19,
      is_featured: 0,
      is_trending: 0,
      is_bestseller: 0,
      express_hubs: ['110024', '400050'],
      matching_partner_dress_id: null,
      jewellery: ['Silver Ear Cuffs', 'Oxidised Bangles'],
      gender: 'women'
    },
    {
      slug: 'budget-yellow-chanderi-suit',
      name: 'Yellow Chanderi Straight Suit',
      designer: 'Biba Essentials',
      category_slug: 'salwar-kameez',
      occasion: 'Haldi',
      original_price: 10000,
      rental_price_3day: 899,
      rental_price_5day: 1199,
      rental_price_7day: 1499,
      security_deposit: 900,
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      stock: { XS: 1, S: 2, M: 3, L: 2, XL: 1 },
      colors: ['Marigold Yellow', 'Lemon Yellow'],
      fabric: 'Chanderi Cotton Silk',
      embroidery: 'Handblock Printed Dabu Motifs',
      description: 'Sunny marigold chanderi suit with handblock dabu print—the quintessential Haldi outfit, airy and photogenic.',
      images: ['/images/dress-womens-5.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-womens-5.jpg', note: 'Lightweight chanderi straight cut' }],
      rating_avg: 4.2,
      review_count: 24,
      is_featured: 0,
      is_trending: 0,
      is_bestseller: 0,
      express_hubs: ['110024', '560001'],
      matching_partner_dress_id: null,
      jewellery: ['Marigold Floral Necklace', 'Stacked Bangles'],
      gender: 'women'
    },
    {
      slug: 'budget-lavender-georgette-saree',
      name: 'Lavender Georgette Printed Saree',
      designer: 'Suta Co-ord',
      category_slug: 'sarees',
      occasion: 'Wedding Ceremony',
      original_price: 16000,
      rental_price_3day: 1499,
      rental_price_5day: 1899,
      rental_price_7day: 2199,
      security_deposit: 1500,
      sizes: ['Free Size'],
      stock: { 'Free Size': 4 },
      colors: ['Lavender', 'Dusty Rose'],
      fabric: 'Georgette',
      embroidery: 'Digital Floral Print with Zari Border',
      description: 'Dreamy lavender georgette saree with zari border and floral print—a versatile pick for wedding guests and families.',
      images: ['/images/dress-womens-6.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-womens-6.jpg', note: 'Pre-stitched georgette drape' }],
      rating_avg: 4.5,
      review_count: 37,
      is_featured: 0,
      is_trending: 1,
      is_bestseller: 0,
      express_hubs: ['110024', '400050', '560001'],
      matching_partner_dress_id: null,
      jewellery: ['Pearl Earrings', 'Silver Bracelet'],
      gender: 'women'
    },
    {
      slug: 'budget-mens-beige-kurta-pyjama',
      name: 'Beige Cotton Linen Kurta Pyjama Set',
      designer: 'Manyavar Basics',
      category_slug: 'mens-wedding-wear',
      occasion: 'Haldi',
      original_price: 8000,
      rental_price_3day: 799,
      rental_price_5day: 1099,
      rental_price_7day: 1399,
      security_deposit: 800,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      stock: { S: 2, M: 3, L: 3, XL: 2, XXL: 1 },
      colors: ['Beige', 'Off-White'],
      fabric: 'Cotton Linen Blend',
      embroidery: 'Minimal Chikankari Neckline',
      description: 'Relaxed beige cotton-linen kurta pyjama with minimal chikankari neckline—the go-to for Haldi, Mehndi, and daytime ceremonies.',
      images: ['/images/dress-mens-5.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-mens-5.jpg', note: 'Straight-cut relaxed silhouette' }],
      rating_avg: 4.3,
      review_count: 18,
      is_featured: 0,
      is_trending: 0,
      is_bestseller: 0,
      express_hubs: ['110024', '400050'],
      matching_partner_dress_id: null,
      jewellery: ['Floral Safa', 'Wooden Mojari Shoes'],
      gender: 'men'
    },
    {
      slug: 'budget-mens-white-nehru-jacket-kurta',
      name: 'White Nehru Jacket & Kurta Combo',
      designer: 'Raymond Made to Measure',
      category_slug: 'mens-wedding-wear',
      occasion: 'Reception',
      original_price: 12000,
      rental_price_3day: 1199,
      rental_price_5day: 1499,
      rental_price_7day: 1799,
      security_deposit: 1200,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      stock: { S: 2, M: 3, L: 3, XL: 2, XXL: 1 },
      colors: ['White', 'Ivory'],
      fabric: 'Cotton Blend',
      embroidery: 'Printed Paisley Nehru Jacket',
      description: 'Crisp white kurta paired with printed paisley Nehru jacket—a smart and affordable look for Reception evenings and engagement parties.',
      images: ['/images/dress-mens-9.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-mens-9.jpg', note: 'Nehru jacket over long kurta' }],
      rating_avg: 4.4,
      review_count: 22,
      is_featured: 0,
      is_trending: 1,
      is_bestseller: 0,
      express_hubs: ['110024', '400050', '560001'],
      matching_partner_dress_id: null,
      jewellery: ['Pocket Square', 'Brown Juttis'],
      gender: 'men'
    },
    {
      slug: 'budget-peach-sharara-suit',
      name: 'Peach Embroidered Sharara Suit',
      designer: 'Pantaloons Festive',
      category_slug: 'sharara-sets',
      occasion: 'Sangeet',
      original_price: 15000,
      rental_price_3day: 1399,
      rental_price_5day: 1799,
      rental_price_7day: 2099,
      security_deposit: 1400,
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      stock: { XS: 1, S: 2, M: 3, L: 2, XL: 1 },
      colors: ['Peach', 'Nude Rose'],
      fabric: 'Chiffon & Net',
      embroidery: 'Resham & Sequin Yoke',
      description: 'Chic peach chiffon sharara set with resham and sequin yoke embroidery—a perfect Sangeet or Cocktail night outfit within budget.',
      images: ['/images/dress-womens-7.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-womens-7.jpg', note: 'Wide-leg sharara with embroidered dupatta' }],
      rating_avg: 4.6,
      review_count: 29,
      is_featured: 1,
      is_trending: 1,
      is_bestseller: 0,
      express_hubs: ['110024', '400050'],
      matching_partner_dress_id: null,
      jewellery: ['Kundan Earrings', 'Peach Bangles'],
      gender: 'women'
    },
    {
      slug: 'budget-navy-indo-western-jacket',
      name: 'Navy Indo-Western Jacket & Kurta',
      designer: 'Peter England Occasions',
      category_slug: 'mens-wedding-wear',
      occasion: 'Cocktail',
      original_price: 11000,
      rental_price_3day: 1099,
      rental_price_5day: 1399,
      rental_price_7day: 1699,
      security_deposit: 1100,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      stock: { S: 2, M: 3, L: 3, XL: 2, XXL: 1 },
      colors: ['Navy Blue', 'Midnight Blue'],
      fabric: 'Polyester Blend',
      embroidery: 'Printed Slim Jacket with Mandarin Collar',
      description: 'Sharp navy Indo-Western printed jacket over contrast kurta—a stylish and affordable choice for Cocktail, Reception, and Sangeet evenings.',
      images: ['/images/dress-mens-8.jpg'],
      view360: [{ angle: 'Front', image: '/images/dress-mens-8.jpg', note: 'Slim-fit jacket + kurta pairing' }],
      rating_avg: 4.3,
      review_count: 16,
      is_featured: 0,
      is_trending: 0,
      is_bestseller: 0,
      express_hubs: ['110024', '400050', '560001'],
      matching_partner_dress_id: null,
      jewellery: ['Silver Cufflinks', 'Leather Mojari'],
      gender: 'men'
    }
  ];

  for (const b of budgetOutfits) {
    await db.run(
      `INSERT OR IGNORE INTO dresses (
        slug, name, designer, category_slug, occasion,
        original_price, rental_price_3day, rental_price_5day, rental_price_7day, security_deposit,
        sizes_json, size_stock_json, colors_json, fabric, embroidery, description,
        images_json, view_360_json, rating_avg, review_count,
        is_featured, is_trending, is_bestseller, express_hub_pincodes_json,
        matching_partner_dress_id, matching_jewellery_json, gender
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      b.slug, b.name, b.designer, b.category_slug, b.occasion,
      b.original_price, b.rental_price_3day, b.rental_price_5day, b.rental_price_7day, b.security_deposit,
      JSON.stringify(b.sizes), JSON.stringify(b.stock), JSON.stringify(b.colors),
      b.fabric, b.embroidery, b.description,
      JSON.stringify(b.images), JSON.stringify(b.view360),
      b.rating_avg, b.review_count,
      b.is_featured, b.is_trending, b.is_bestseller,
      JSON.stringify(b.express_hubs), b.matching_partner_dress_id, JSON.stringify(b.jewellery), b.gender
    );
    // Set gender correctly on existing rows too
    await db.run('UPDATE dresses SET gender = ? WHERE slug = ?', b.gender, b.slug);
  }

  const couponCount = (await db.get('SELECT COUNT(*) as c FROM coupons')).c;
  if (couponCount === 0) {
    const cSql = `
      INSERT OR IGNORE INTO coupons (code, title, description, discount_type, discount_value, max_discount, min_order, tag, valid_until, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `;
    await db.run(cSql, 'FIRSTLUXE20', 'First Bridal Booking — 20% Off', 'Enjoy 20% off (up to ₹6,000) on your very first designer rental.', 'PERCENT', 20, 6000, 5000, 'FIRST_BOOKING', '2026-12-31');
    await db.run(cSql, 'SHAADI5000', 'Wedding Season Trousseau Offer', 'Flat ₹5,000 off on bridal & reception rentals above ₹20,000.', 'FLAT', 5000, 5000, 20000, 'WEDDING_SEASON', '2026-12-31');
    await db.run(cSql, 'FESTIVE15', 'Festive Celebration Edit', 'Save 15% (up to ₹4,000) on Haldi, Mehndi & Sangeet outfits.', 'PERCENT', 15, 4000, 4000, 'FESTIVAL', '2026-12-31');
    await db.run(cSql, 'NOORVIP2500', 'Referral & Royal Membership Perk', 'Flat ₹2,500 off for referred brides & Royal Gold members.', 'FLAT', 2500, 2500, 8000, 'REFERRAL', '2026-12-31');
  }

  const zoneCount = (await db.get('SELECT COUNT(*) as c FROM delivery_zones')).c;
  if (zoneCount === 0) {
    const zSql = `
      INSERT OR IGNORE INTO delivery_zones (pincode, city, area, hub_name, express_30min_supported, partner_available, same_day_supported, standard_days, express_fee, same_day_fee, scheduled_fee, lat, lng)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await db.run(zSql, '110024', 'New Delhi', 'Defence Colony & South Ex', 'Noor & Zari South Delhi Flagship Hub', 1, 1, 1, 1, 499, 249, 0, 28.5733, 77.2325);
    await db.run(zSql, '110001', 'New Delhi', 'Connaught Place & Janpath', 'Noor & Zari South Delhi Flagship Hub', 1, 1, 1, 1, 499, 249, 0, 28.6315, 77.2167);
    await db.run(zSql, '400050', 'Mumbai', 'Bandra West & Pali Hill', 'Noor & Zari Bandra Couture Salon', 1, 1, 1, 1, 499, 249, 0, 19.0596, 72.8295);
    await db.run(zSql, '400001', 'Mumbai', 'Fort & Colaba', 'Noor & Zari Bandra Couture Salon', 1, 0, 1, 1, 499, 249, 0, 18.9322, 72.8328);
    await db.run(zSql, '560001', 'Bengaluru', 'MG Road & Lavelle Road', 'Noor & Zari Bengaluru Atelier', 1, 1, 1, 1, 499, 249, 0, 12.9716, 77.5946);
    await db.run(zSql, '302001', 'Jaipur', 'MI Road & C-Scheme', 'Jaipur Partner Boutique', 0, 0, 1, 2, 0, 299, 0, 26.9124, 75.7873);
    await db.run(zSql, '500034', 'Hyderabad', 'Banjara Hills', 'Hyderabad Partner Lounge', 0, 0, 1, 2, 0, 299, 0, 17.4156, 78.4347);
  }

  const centreCount = (await db.get('SELECT COUNT(*) as c FROM collection_centres')).c;
  if (centreCount === 0) {
    const ccSql = `
      INSERT INTO collection_centres (name, city, address, pincode, hours, phone, lat, lng, trial_rooms_available)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await db.run(ccSql, 'Noor & Zari South Delhi Flagship', 'New Delhi', 'D-18, Defence Colony Main Market, New Delhi', '110024', '10:30 AM – 8:30 PM (Daily)', '+91 11 4120 8800', 28.5733, 77.2325, 6);
    await db.run(ccSql, 'Noor & Zari Bandra Couture Salon', 'Mumbai', '14th Road, Off Pali Hill, Bandra West, Mumbai', '400050', '11:00 AM – 9:00 PM (Daily)', '+91 22 6671 4400', 19.0596, 72.8295, 5);
    await db.run(ccSql, 'Noor & Zari Lavelle Atelier', 'Bengaluru', '42 Lavelle Road, Shanthala Nagar, Bengaluru', '560001', '10:30 AM – 8:30 PM (Daily)', '+91 80 4112 9900', 12.9716, 77.5946, 4);
    await db.run(ccSql, 'Noor & Zari Jaipur Heritage Lounge', 'Jaipur', 'Prithviraj Road, C-Scheme, Jaipur', '302001', '11:00 AM – 8:00 PM (Tue–Sun)', '+91 141 237 5500', 26.9124, 75.7873, 3);
  }

  const reviewCount = (await db.get('SELECT COUNT(*) as c FROM reviews')).c;
  if (reviewCount === 0) {
    const revSql = `
      INSERT INTO reviews (dress_id, user_id, user_name, rating_overall, rating_quality, rating_fit, rating_delivery, comment, photo_url, photo_consent, verified_rental)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `;
    await db.run(revSql, 1, 2, 'Aishwarya Malhotra', 5, 5, 5, 5, 'Wore the Maharani Zardozi Lehenga for my Udaipur pheras. Saved over ₹3.9 lakhs and every guest thought it was bespoke!', '/images/dress-bridal-lehenga-1.jpg', 1);
    await db.run(revSql, 1, 2, 'Rhea Singhania', 5, 5, 4, 5, 'Steam-pressed, spotless, and tailored to my exact blouse measurements using Smart Size Check.', null, 0);
    await db.run(revSql, 2, 2, 'Kavya Nair', 5, 5, 5, 5, 'The ivory chikankari lehenga photographed like an absolute dream in daylight. Security deposit was refunded within 24 hours of pickup.', '/images/dress-bridal-lehenga-2.jpg', 1);
    await db.run(revSql, 4, 2, 'Sana Merchant', 5, 5, 5, 5, 'Used 30-minute express delivery in Bandra when my reception outfit had a last-minute zip issue—lifesavers!', '/images/dress-reception-1.jpg', 1);
    await db.run(revSql, 8, 2, 'Niharika Verma', 5, 5, 5, 4, 'Danced for 3 hours straight at my Sangeet. The cape drape stayed effortless all night.', '/images/dress-sangeet-1.jpg', 1);
  }

  const bookingCount = (await db.get('SELECT COUNT(*) as c FROM bookings')).c;
  if (bookingCount === 0 && brideUser) {
    await db.run(
      `INSERT OR IGNORE INTO bookings (booking_code, user_id, status, payment_method, payment_mode, payment_status, subtotal_rental, styling_total, security_deposit, delivery_fee, discount_amount, coupon_code, total_payable, delivery_type, delivery_address_json, delivery_eta, delivery_partner_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      'NZ-2026-1001', brideUser.id, 'OUT_FOR_DELIVERY', 'UPI', 'SANDBOX_DEMO', 'PAID_SANDBOX',
      24999, 4500, 15000, 499, 5000, 'SHAADI5000', 39998,
      'EXPRESS_30MIN',
      JSON.stringify({ full_name: 'Meera Kapoor', line1: 'B-42, Defence Colony', city: 'New Delhi', pincode: '110024', phone: '+91 98201 44512' }),
      '25–30 mins from South Delhi Flagship Hub',
      'Sanitized garment bag & complimentary steamer kit dispatched'
    );
    const b1Row = await db.get("SELECT id FROM bookings WHERE booking_code = 'NZ-2026-1001'");
    if (b1Row && (await db.get('SELECT COUNT(*) as c FROM booking_items WHERE booking_id = ?', b1Row.id)).c === 0) {
      await db.run(
        `INSERT INTO booking_items (booking_id, dress_id, dress_name, dress_image, size, color, event_date, start_date, end_date, duration_days, rental_price, security_deposit, custom_measurements_json, styling_addons_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        b1Row.id, 1, 'Maharani Zardozi Crimson Bridal Lehenga', '/images/dress-bridal-lehenga-1.jpg',
        'M', 'Burgundy Crimson', '2026-12-05', '2026-12-04', '2026-12-06', 3, 24999, 15000,
        JSON.stringify({ bust: 35, waist: 28, hip: 38 }),
        JSON.stringify([{ id: 'jewellery', name: 'Royal Jadau Kundan Jewellery Rental', price: 3000 }, { id: 'dupatta', name: 'Double Dupatta Bridal Draping', price: 1500 }])
      );
    }

    await db.run(
      `INSERT OR IGNORE INTO bookings (booking_code, user_id, status, payment_method, payment_mode, payment_status, subtotal_rental, styling_total, security_deposit, delivery_fee, discount_amount, coupon_code, total_payable, delivery_type, delivery_address_json, delivery_eta, delivery_partner_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      'NZ-2026-0984', brideUser.id, 'RETURNED', 'CARD', 'SANDBOX_DEMO', 'PAID_SANDBOX',
      10999, 0, 7000, 0, 1650, 'FESTIVE15', 16349,
      'SCHEDULED',
      JSON.stringify({ full_name: 'Meera Kapoor', line1: 'B-42, Defence Colony', city: 'New Delhi', pincode: '110024', phone: '+91 98201 44512' }),
      'Delivered on 2026-11-18',
      'Returned & cleared boutique inspection'
    );
    const b2Row = await db.get("SELECT id FROM bookings WHERE booking_code = 'NZ-2026-0984'");
    if (b2Row && (await db.get('SELECT COUNT(*) as c FROM booking_items WHERE booking_id = ?', b2Row.id)).c === 0) {
      await db.run(
        `INSERT INTO booking_items (booking_id, dress_id, dress_name, dress_image, size, color, event_date, start_date, end_date, duration_days, rental_price, security_deposit)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        b2Row.id, 8, 'Sitara Champagne Shimmer Sangeet Cape Lehenga', '/images/dress-sangeet-1.jpg',
        'M', 'Champagne Gold', '2026-11-20', '2026-11-19', '2026-11-21', 3, 10999, 7000
      );
    }
    if (b2Row) {
      await db.run(
        `INSERT OR IGNORE INTO returns (booking_id, booking_code, user_id, return_mode, pickup_date, pickup_slot, status, late_days, late_fee, damage_fee, condition_notes, refund_amount, refund_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        b2Row.id, 'NZ-2026-0984', brideUser.id, 'HOME_PICKUP', '2026-11-22', '10:00 AM – 1:00 PM', 'DEPOSIT_REFUNDED', 0, 0, 0, 'Passed 12-point quality check. Zero damage.', 7000, 'COMPLETED'
      );
    }
  }

  const ticketCount = (await db.get('SELECT COUNT(*) as c FROM support_tickets')).c;
  if (ticketCount === 0) {
    await db.run(
      `INSERT OR IGNORE INTO support_tickets (ticket_code, user_id, name, email, category, subject, message, status, admin_reply)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      'SUP-4102', brideUser ? brideUser.id : null, 'Meera Kapoor', 'meera@example.com', 'Size & Fitting', 'Blouse margin request for Maharani Lehenga', 'Can your Defence Colony master tailor add 1.5 inch side margin on size M?', 'RESOLVED', 'Yes! We have noted 1.5-inch reversible margin tailoring on NZ-2026-1001 at zero extra charge.'
    );
  }
}

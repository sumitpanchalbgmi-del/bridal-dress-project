import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, storageInfo } from '../db.js';
import { asyncHandler, requireAuth, requireAdmin } from '../middleware/auth.js';
import { hydrateDress } from './dresses.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : process.env.VERCEL
    ? path.join(os.tmpdir(), 'noor-zari-uploads')
    : path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, and WEBP image files are allowed.'));
    }
    cb(null, true);
  },
});

const router = Router();

router.use(requireAuth, requireAdmin);

function parseListField(val, fallback) {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val.split(',').map((v) => v.trim()).filter(Boolean);
  }
  return fallback;
}

function validateRates({ original_price, rental_price_3day, rental_price_5day, rental_price_7day, security_deposit }) {
  const nums = [
    ['Original price', original_price],
    ['3-day rental rate', rental_price_3day],
    ['5-day rental rate', rental_price_5day],
    ['7-day rental rate', rental_price_7day],
    ['Security deposit', security_deposit],
  ];
  for (const [label, v] of nums) {
    if (v !== undefined && (Number.isNaN(Number(v)) || Number(v) < 0)) {
      return `${label} must be a valid non-negative number.`;
    }
  }
  if (rental_price_3day !== undefined && Number(rental_price_3day) <= 0) {
    return '3-day rental rate must be greater than ₹0.';
  }
  return null;
}

router.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select an image file to upload.' });
  }
  // On serverless or free cloud deployments (Vercel / Render free + Turso), store inline data URI so images persist permanently in DB
  if (process.env.VERCEL || process.env.INLINE_UPLOADS === 'true' || process.env.TURSO_DATABASE_URL) {
    const base64 = req.file.buffer.toString('base64');
    return res.status(201).json({
      url: `data:${req.file.mimetype};base64,${base64}`,
      storage: 'inline-data-uri',
    });
  }

  const ext = path.extname(req.file.originalname) || '.jpg';
  const filename = `dress-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
  fs.writeFileSync(path.join(uploadDir, filename), req.file.buffer);
  return res.status(201).json({
    url: `/uploads/${filename}`,
    storage: 'local-disk',
  });
});

router.get('/analytics', asyncHandler(async (_req, res) => {
  const revenueRow = await db.get("SELECT COALESCE(SUM(subtotal_rental + styling_total + delivery_fee - discount_amount), 0) as rental_revenue, COUNT(*) as total_bookings FROM bookings WHERE status != 'CANCELLED'");
  const activeRentals = (await db.get("SELECT COUNT(*) as c FROM bookings WHERE status IN ('CONFIRMED_SANDBOX', 'CONFIRMED', 'PENDING_PAYMENT', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'IN_USE', 'RETURN_SCHEDULED')")).c;
  const totalCustomers = (await db.get("SELECT COUNT(*) as c FROM users WHERE role = 'customer'")).c;
  const openTickets = (await db.get("SELECT COUNT(*) as c FROM support_tickets WHERE status != 'RESOLVED'")).c;
  const pendingRefunds = await db.get("SELECT COALESCE(SUM(refund_amount), 0) as total, COUNT(*) as count FROM returns WHERE refund_status != 'COMPLETED'");

  const popularDresses = await db.all(`
    SELECT d.id, d.name, d.designer, d.category_slug, d.rental_price_3day, d.rating_avg,
           COUNT(bi.id) as booking_count, COALESCE(SUM(bi.rental_price), 0) as earned
    FROM dresses d
    LEFT JOIN booking_items bi ON bi.dress_id = d.id
    WHERE COALESCE(d.is_active, 1) = 1
    GROUP BY d.id
    ORDER BY booking_count DESC, d.is_bestseller DESC
    LIMIT 6
  `);

  const monthlyBookings = await db.all(`
    SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as bookings,
           COALESCE(SUM(subtotal_rental + styling_total), 0) as revenue
    FROM bookings
    WHERE status != 'CANCELLED'
    GROUP BY month
    ORDER BY month DESC
    LIMIT 6
  `);

  const categoryBreakdown = await db.all(`
    SELECT c.name, COUNT(d.id) as dress_count
    FROM categories c
    LEFT JOIN dresses d ON d.category_slug = c.slug AND COALESCE(d.is_active, 1) = 1
    GROUP BY c.slug
    ORDER BY c.sort_order ASC
  `);

  res.json({
    storageInfo,
    kpis: {
      rental_revenue: revenueRow.rental_revenue,
      total_bookings: revenueRow.total_bookings,
      active_rentals: activeRentals,
      total_customers: totalCustomers,
      open_tickets: openTickets,
      pending_refund_total: pendingRefunds.total,
      pending_refund_count: pendingRefunds.count,
    },
    popularDresses,
    monthlyBookings,
    categoryBreakdown,
  });
}));

router.get('/overview', asyncHandler(async (_req, res) => {
  const dresses = (await db.all('SELECT * FROM dresses ORDER BY COALESCE(is_active, 1) DESC, id DESC')).map(hydrateDress);
  const categories = await db.all('SELECT * FROM categories ORDER BY sort_order ASC');
  const bookingRows = await db.all(`
    SELECT b.*, u.name as customer_name, u.email as customer_email
    FROM bookings b
    JOIN users u ON u.id = b.user_id
    ORDER BY b.id DESC
  `);
  const bookings = [];
  for (const b of bookingRows) {
    bookings.push({
      ...b,
      delivery_address: JSON.parse(b.delivery_address_json || '{}'),
      items: await db.all('SELECT * FROM booking_items WHERE booking_id = ?', b.id),
    });
  }
  const returns = await db.all(`
    SELECT r.*, u.name as customer_name, b.security_deposit
    FROM returns r
    JOIN users u ON u.id = r.user_id
    JOIN bookings b ON b.id = r.booking_id
    ORDER BY r.id DESC
  `);
  const customers = await db.all("SELECT id, name, email, phone, loyalty_points, membership_tier, created_at FROM users WHERE role = 'customer' ORDER BY id DESC");
  const coupons = await db.all('SELECT * FROM coupons ORDER BY id DESC');
  const tickets = await db.all('SELECT * FROM support_tickets ORDER BY id DESC');
  const reviews = await db.all(`
    SELECT r.*, d.name as dress_name
    FROM reviews r
    JOIN dresses d ON d.id = r.dress_id
    ORDER BY r.id DESC
  `);
  const deliveryZones = await db.all('SELECT * FROM delivery_zones ORDER BY city ASC, pincode ASC');

  res.json({ storageInfo, dresses, categories, bookings, returns, customers, coupons, tickets, reviews, deliveryZones });
}));

router.post('/dresses', asyncHandler(async (req, res) => {
  const {
    name,
    designer,
    category_slug,
    occasion = 'Wedding Ceremony',
    original_price,
    rental_price_3day,
    rental_price_5day,
    rental_price_7day,
    security_deposit = 8000,
    sizes = ['XS', 'S', 'M', 'L', 'XL'],
    size_stock,
    colors = ['Champagne Gold', 'Ivory White'],
    fabric = 'Pure Silk',
    embroidery = 'Handcrafted Zardozi',
    description = '',
    images = ['/images/dress-bridal-lehenga-1.jpg'],
    express_hub_pincodes = ['110024', '400050'],
    matching_jewellery = [],
    gender,
    is_featured = false,
    is_trending = false,
    is_bestseller = false,
  } = req.body;

  if (!name?.trim() || !designer?.trim() || !category_slug || !rental_price_3day) {
    return res.status(400).json({ error: 'Name, designer, category, and 3-day rental rate are required.' });
  }

  const resolvedGender = ['women', 'men', 'unisex'].includes(String(gender || '').toLowerCase())
    ? String(gender).toLowerCase()
    : (category_slug === 'mens-wedding-wear' ? 'men' : 'women');

  const rateErr = validateRates({ original_price, rental_price_3day, rental_price_5day, rental_price_7day, security_deposit });
  if (rateErr) return res.status(400).json({ error: rateErr });

  const parsedSizes = parseListField(sizes, ['XS', 'S', 'M', 'L', 'XL']);
  const finalStock = size_stock && typeof size_stock === 'object'
    ? size_stock
    : Object.fromEntries(parsedSizes.map((sz) => [sz, 2]));
  const parsedColors = parseListField(colors, ['Champagne Gold']);
  const parsedImages = parseListField(images, ['/images/dress-bridal-lehenga-1.jpg']);
  const parsedJewellery = parseListField(matching_jewellery, []);
  const parsedHubs = parseListField(express_hub_pincodes, ['110024', '400050']);

  const r3 = Number(rental_price_3day);
  const r5 = Number(rental_price_5day || Math.round(r3 * 1.3));
  const r7 = Number(rental_price_7day || Math.round(r3 * 1.6));
  const mrp = Number(original_price || r3 * 15);
  const dep = Number(security_deposit);

  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-4)}`;
  const resInsert = await db.run(
    `INSERT INTO dresses (
      slug, name, designer, category_slug, occasion,
      original_price, rental_price_3day, rental_price_5day, rental_price_7day, security_deposit,
      sizes_json, size_stock_json, colors_json, fabric, embroidery, description,
      images_json, view_360_json, is_featured, is_trending, is_bestseller,
      express_hub_pincodes_json, matching_jewellery_json, gender, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    slug, name.trim(), designer.trim(), category_slug, occasion.trim(),
    mrp, r3, r5, r7, dep,
    JSON.stringify(parsedSizes), JSON.stringify(finalStock), JSON.stringify(parsedColors),
    fabric.trim(), embroidery.trim(), description.trim(),
    JSON.stringify(parsedImages),
    JSON.stringify(parsedImages.map((img, i) => ({ angle: i === 0 ? 'Front Silhouette' : `Detail View ${i + 1}`, image: img, note: 'Atelier Studio Preview' }))),
    is_featured ? 1 : 0, is_trending ? 1 : 0, is_bestseller ? 1 : 0,
    JSON.stringify(parsedHubs), JSON.stringify(parsedJewellery), resolvedGender
  );

  const dress = hydrateDress(await db.get('SELECT * FROM dresses WHERE id = ?', resInsert.lastInsertRowid));
  res.status(201).json({ dress });
}));

router.put('/dresses/:id', asyncHandler(async (req, res) => {
  const existing = await db.get('SELECT * FROM dresses WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Dress not found.' });

  const {
    name = existing.name,
    designer = existing.designer,
    category_slug = existing.category_slug,
    occasion = existing.occasion,
    original_price = existing.original_price,
    rental_price_3day = existing.rental_price_3day,
    rental_price_5day = existing.rental_price_5day,
    rental_price_7day = existing.rental_price_7day,
    security_deposit = existing.security_deposit,
    sizes,
    size_stock,
    colors,
    fabric = existing.fabric,
    embroidery = existing.embroidery,
    description = existing.description,
    images,
    express_hub_pincodes,
    matching_jewellery,
    gender,
    is_featured,
    is_trending,
    is_bestseller,
    is_active,
  } = req.body;

  const resolvedGender = ['women', 'men', 'unisex'].includes(String(gender || '').toLowerCase())
    ? String(gender).toLowerCase()
    : (existing.gender || (category_slug === 'mens-wedding-wear' ? 'men' : 'women'));

  const rateErr = validateRates({ original_price, rental_price_3day, rental_price_5day, rental_price_7day, security_deposit });
  if (rateErr) return res.status(400).json({ error: rateErr });

  const nextImages = images ? parseListField(images, JSON.parse(existing.images_json || '[]')) : JSON.parse(existing.images_json || '[]');
  const nextSizes = sizes ? parseListField(sizes, JSON.parse(existing.sizes_json || '[]')) : JSON.parse(existing.sizes_json || '[]');
  const nextColors = colors ? parseListField(colors, JSON.parse(existing.colors_json || '[]')) : JSON.parse(existing.colors_json || '[]');
  const nextJewellery = matching_jewellery !== undefined
    ? parseListField(matching_jewellery, [])
    : JSON.parse(existing.matching_jewellery_json || '[]');
  const nextHubs = express_hub_pincodes !== undefined
    ? parseListField(express_hub_pincodes, [])
    : JSON.parse(existing.express_hub_pincodes_json || '[]');

  await db.run(
    `UPDATE dresses
     SET name = ?, designer = ?, category_slug = ?, occasion = ?,
         original_price = ?, rental_price_3day = ?, rental_price_5day = ?, rental_price_7day = ?, security_deposit = ?,
         sizes_json = ?, size_stock_json = ?, colors_json = ?,
         fabric = ?, embroidery = ?, description = ?,
         images_json = ?, view_360_json = ?,
         express_hub_pincodes_json = ?, matching_jewellery_json = ?,
         gender = ?, is_featured = ?, is_trending = ?, is_bestseller = ?, is_active = ?
     WHERE id = ?`,
    String(name).trim(),
    String(designer).trim(),
    category_slug,
    String(occasion).trim(),
    Number(original_price),
    Number(rental_price_3day),
    Number(rental_price_5day),
    Number(rental_price_7day),
    Number(security_deposit),
    JSON.stringify(nextSizes),
    size_stock ? JSON.stringify(size_stock) : existing.size_stock_json,
    JSON.stringify(nextColors),
    String(fabric).trim(),
    String(embroidery).trim(),
    String(description).trim(),
    JSON.stringify(nextImages),
    JSON.stringify(nextImages.map((img, i) => ({ angle: i === 0 ? 'Front Silhouette' : `Detail View ${i + 1}`, image: img, note: 'Atelier Studio Preview' }))),
    JSON.stringify(nextHubs),
    JSON.stringify(nextJewellery),
    resolvedGender,
    is_featured !== undefined ? (is_featured ? 1 : 0) : existing.is_featured,
    is_trending !== undefined ? (is_trending ? 1 : 0) : existing.is_trending,
    is_bestseller !== undefined ? (is_bestseller ? 1 : 0) : existing.is_bestseller,
    is_active !== undefined ? (is_active ? 1 : 0) : (existing.is_active ?? 1),
    existing.id
  );

  res.json({ dress: hydrateDress(await db.get('SELECT * FROM dresses WHERE id = ?', existing.id)) });
}));

router.patch('/dresses/:id/rates', asyncHandler(async (req, res) => {
  const existing = await db.get('SELECT * FROM dresses WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Dress not found.' });

  const {
    original_price = existing.original_price,
    rental_price_3day = existing.rental_price_3day,
    rental_price_5day = existing.rental_price_5day,
    rental_price_7day = existing.rental_price_7day,
    security_deposit = existing.security_deposit,
  } = req.body;

  const rateErr = validateRates({ original_price, rental_price_3day, rental_price_5day, rental_price_7day, security_deposit });
  if (rateErr) return res.status(400).json({ error: rateErr });

  await db.run(
    `UPDATE dresses
     SET original_price = ?, rental_price_3day = ?, rental_price_5day = ?, rental_price_7day = ?, security_deposit = ?
     WHERE id = ?`,
    Number(original_price),
    Number(rental_price_3day),
    Number(rental_price_5day),
    Number(rental_price_7day),
    Number(security_deposit),
    existing.id
  );

  res.json({ dress: hydrateDress(await db.get('SELECT * FROM dresses WHERE id = ?', existing.id)) });
}));

router.post('/dresses/bulk-rates', asyncHandler(async (req, res) => {
  const { category_slug = 'all', percent_change = 0, include_deposit = false } = req.body;
  const pct = Number(percent_change);
  if (Number.isNaN(pct) || pct <= -90 || pct > 300) {
    return res.status(400).json({ error: 'Percentage change must be between -89% and +300%.' });
  }
  const factor = 1 + pct / 100;

  const targetDresses = category_slug === 'all'
    ? await db.all('SELECT * FROM dresses WHERE COALESCE(is_active, 1) = 1')
    : await db.all('SELECT * FROM dresses WHERE category_slug = ? AND COALESCE(is_active, 1) = 1', category_slug);

  for (const d of targetDresses) {
    await db.run(
      `UPDATE dresses
       SET rental_price_3day = ?, rental_price_5day = ?, rental_price_7day = ?, security_deposit = ?
       WHERE id = ?`,
      Math.max(499, Math.round(d.rental_price_3day * factor)),
      Math.max(699, Math.round(d.rental_price_5day * factor)),
      Math.max(899, Math.round(d.rental_price_7day * factor)),
      include_deposit ? Math.max(500, Math.round(d.security_deposit * factor)) : d.security_deposit,
      d.id
    );
  }

  res.json({ updatedCount: targetDresses.length, percent_change: pct });
}));

router.delete('/dresses/:id', asyncHandler(async (req, res) => {
  const existing = await db.get('SELECT id FROM dresses WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Dress not found.' });

  const hasBookings = (await db.get('SELECT COUNT(*) as c FROM booking_items WHERE dress_id = ?', existing.id)).c;
  if (hasBookings > 0) {
    await db.run('UPDATE dresses SET is_active = 0 WHERE id = ?', existing.id);
    return res.json({ ok: true, archived: true, message: 'Outfit archived (historical booking ledger preserved).' });
  }

  await db.run('DELETE FROM dresses WHERE id = ?', existing.id);
  res.json({ ok: true, archived: false });
}));

router.post('/categories', asyncHandler(async (req, res) => {
  const { name, tagline = 'Curated Couture', description = '', image_url = '/images/dress-bridal-lehenga-1.jpg', is_bridal = false } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Category name is required.' });
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const existing = await db.get('SELECT id FROM categories WHERE slug = ?', slug);
  if (existing) return res.status(409).json({ error: 'Category already exists.' });
  const maxOrder = (await db.get('SELECT COALESCE(MAX(sort_order), 0) as m FROM categories')).m;
  const r = await db.run(
    `INSERT INTO categories (slug, name, tagline, description, image_url, sort_order, is_bridal)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    slug, name.trim(), tagline.trim(), description.trim(), image_url, maxOrder + 1, is_bridal ? 1 : 0
  );
  res.status(201).json({ category: await db.get('SELECT * FROM categories WHERE id = ?', r.lastInsertRowid) });
}));

router.put('/categories/:id', asyncHandler(async (req, res) => {
  const existing = await db.get('SELECT * FROM categories WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Category not found.' });
  const { name = existing.name, tagline = existing.tagline, description = existing.description, image_url = existing.image_url, is_bridal } = req.body;
  await db.run(
    'UPDATE categories SET name = ?, tagline = ?, description = ?, image_url = ?, is_bridal = ? WHERE id = ?',
    name.trim(), tagline.trim(), description.trim(), image_url, is_bridal !== undefined ? (is_bridal ? 1 : 0) : existing.is_bridal, existing.id
  );
  res.json({ category: await db.get('SELECT * FROM categories WHERE id = ?', existing.id) });
}));

router.delete('/categories/:id', asyncHandler(async (req, res) => {
  const existing = await db.get('SELECT * FROM categories WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Category not found.' });
  const dressCount = (await db.get('SELECT COUNT(*) as c FROM dresses WHERE category_slug = ? AND COALESCE(is_active, 1) = 1', existing.slug)).c;
  if (dressCount > 0) {
    return res.status(409).json({ error: `Cannot delete "${existing.name}" while ${dressCount} active outfit(s) belong to it.` });
  }
  await db.run('DELETE FROM categories WHERE id = ?', existing.id);
  res.json({ ok: true });
}));

router.patch('/bookings/:id', asyncHandler(async (req, res) => {
  const { status, delivery_eta, delivery_partner_note } = req.body;
  const existing = await db.get('SELECT * FROM bookings WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Booking not found.' });
  await db.run(
    `UPDATE bookings
     SET status = COALESCE(?, status),
         delivery_eta = COALESCE(?, delivery_eta),
         delivery_partner_note = COALESCE(?, delivery_partner_note)
     WHERE id = ?`,
    status || null, delivery_eta || null, delivery_partner_note !== undefined ? delivery_partner_note : null, existing.id
  );
  res.json({ booking: await db.get('SELECT * FROM bookings WHERE id = ?', existing.id) });
}));

router.patch('/returns/:id', asyncHandler(async (req, res) => {
  const { status, late_fee, damage_fee, condition_notes, refund_status } = req.body;
  const ret = await db.get('SELECT r.*, b.security_deposit FROM returns r JOIN bookings b ON b.id = r.booking_id WHERE r.id = ?', req.params.id);
  if (!ret) return res.status(404).json({ error: 'Return record not found.' });

  const finalLate = late_fee !== undefined ? Math.max(0, Number(late_fee) || 0) : ret.late_fee;
  const finalDamage = damage_fee !== undefined ? Math.max(0, Number(damage_fee) || 0) : ret.damage_fee;
  const refundAmount = Math.max(0, ret.security_deposit - finalLate - finalDamage);
  const nextRefundStatus = refund_status || (status === 'DEPOSIT_REFUNDED' ? 'COMPLETED' : ret.refund_status);

  await db.run(
    `UPDATE returns
     SET status = COALESCE(?, status),
         late_fee = ?,
         damage_fee = ?,
         condition_notes = ?,
         refund_amount = ?,
         refund_status = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
    status || null, finalLate, finalDamage, condition_notes || ret.condition_notes, refundAmount, nextRefundStatus, ret.id
  );

  if (status === 'DEPOSIT_REFUNDED' || status === 'INSPECTED_CLEAN') {
    await db.run("UPDATE bookings SET status = 'COMPLETED' WHERE id = ?", ret.booking_id);
  }
  res.json({ returnRecord: await db.get('SELECT * FROM returns WHERE id = ?', ret.id) });
}));

router.post('/coupons', asyncHandler(async (req, res) => {
  const { code, title, description = '', discount_type = 'PERCENT', discount_value, max_discount = 5000, min_order = 3000, tag = 'WEDDING_SEASON', valid_until = '2026-12-31' } = req.body;
  if (!code || !title || !discount_value) {
    return res.status(400).json({ error: 'Code, title, and discount value are required.' });
  }
  const r = await db.run(
    `INSERT INTO coupons (code, title, description, discount_type, discount_value, max_discount, min_order, tag, valid_until, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    code.trim().toUpperCase(), title, description, discount_type, Number(discount_value), Number(max_discount), Number(min_order), tag, valid_until
  );
  res.status(201).json({ coupon: await db.get('SELECT * FROM coupons WHERE id = ?', r.lastInsertRowid) });
}));

router.patch('/coupons/:id', asyncHandler(async (req, res) => {
  const existing = await db.get('SELECT * FROM coupons WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Coupon not found.' });
  const nextActive = req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : (existing.is_active ? 0 : 1);
  await db.run('UPDATE coupons SET is_active = ? WHERE id = ?', nextActive, existing.id);
  res.json({ coupon: await db.get('SELECT * FROM coupons WHERE id = ?', existing.id) });
}));

router.delete('/coupons/:id', asyncHandler(async (req, res) => {
  await db.run('DELETE FROM coupons WHERE id = ?', req.params.id);
  res.json({ ok: true });
}));

router.patch('/delivery-zones/:id', asyncHandler(async (req, res) => {
  const existing = await db.get('SELECT * FROM delivery_zones WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Delivery zone not found.' });
  const {
    express_30min_supported = existing.express_30min_supported,
    partner_available = existing.partner_available,
    express_fee = existing.express_fee,
    same_day_fee = existing.same_day_fee,
  } = req.body;
  await db.run(
    `UPDATE delivery_zones
     SET express_30min_supported = ?, partner_available = ?, express_fee = ?, same_day_fee = ?
     WHERE id = ?`,
    express_30min_supported ? 1 : 0,
    partner_available ? 1 : 0,
    Number(express_fee),
    Number(same_day_fee),
    existing.id
  );
  res.json({ zone: await db.get('SELECT * FROM delivery_zones WHERE id = ?', existing.id) });
}));

router.patch('/tickets/:id', asyncHandler(async (req, res) => {
  const { status, admin_reply } = req.body;
  await db.run(
    "UPDATE support_tickets SET status = COALESCE(?, status), admin_reply = COALESCE(?, admin_reply), updated_at = datetime('now') WHERE id = ?",
    status || null, admin_reply || null, req.params.id
  );
  res.json({ ticket: await db.get('SELECT * FROM support_tickets WHERE id = ?', req.params.id) });
}));

export default router;

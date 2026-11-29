import { Router } from 'express';
import { db } from '../db.js';
import { asyncHandler } from '../middleware/auth.js';

const router = Router();

export function hydrateDress(row) {
  if (!row) return null;
  return {
    ...row,
    sizes: JSON.parse(row.sizes_json || '[]'),
    size_stock: JSON.parse(row.size_stock_json || '{}'),
    colors: JSON.parse(row.colors_json || '[]'),
    images: JSON.parse(row.images_json || '[]'),
    view_360: JSON.parse(row.view_360_json || '[]'),
    express_hub_pincodes: JSON.parse(row.express_hub_pincodes_json || '[]'),
    matching_jewellery: JSON.parse(row.matching_jewellery_json || '[]'),
  };
}

router.get('/categories', asyncHandler(async (_req, res) => {
  const categories = await db.all('SELECT * FROM categories ORDER BY sort_order ASC');
  res.json({ categories });
}));

router.get('/', asyncHandler(async (req, res) => {
  const {
    category,
    gender,
    search,
    minPrice,
    maxPrice,
    size,
    color,
    occasion,
    designer,
    duration = '3',
    featured,
    trending,
    bestseller,
    bridalOnly,
    availableStart,
    availableEnd,
    sort = 'featured',
  } = req.query;

  let sql = 'SELECT d.* FROM dresses d';
  const joins = [];
  const where = ['COALESCE(d.is_active, 1) = 1'];
  const params = [];

  if (bridalOnly === 'true') {
    joins.push('JOIN categories c ON c.slug = d.category_slug');
    where.push('c.is_bridal = 1');
  }
  if (gender && gender !== 'all') {
    where.push("(LOWER(COALESCE(d.gender, 'women')) = LOWER(?) OR LOWER(COALESCE(d.gender, 'women')) = 'unisex')");
    params.push(gender);
  }
  if (category && category !== 'all') {
    where.push('d.category_slug = ?');
    params.push(category);
  }
  if (occasion && occasion !== 'all') {
    where.push('LOWER(d.occasion) = LOWER(?)');
    params.push(occasion);
  }
  if (designer && designer !== 'all') {
    where.push('LOWER(d.designer) = LOWER(?)');
    params.push(designer);
  }
  if (featured === 'true') where.push('d.is_featured = 1');
  if (trending === 'true') where.push('d.is_trending = 1');
  if (bestseller === 'true') where.push('d.is_bestseller = 1');

  if (search) {
    where.push('(LOWER(d.name) LIKE ? OR LOWER(d.designer) LIKE ? OR LOWER(d.fabric) LIKE ? OR LOWER(d.occasion) LIKE ?)');
    const q = `%${search.toLowerCase()}%`;
    params.push(q, q, q, q);
  }

  const priceCol = duration === '7' ? 'd.rental_price_7day' : duration === '5' ? 'd.rental_price_5day' : 'd.rental_price_3day';
  if (minPrice) {
    where.push(`${priceCol} >= ?`);
    params.push(Number(minPrice));
  }
  if (maxPrice) {
    where.push(`${priceCol} <= ?`);
    params.push(Number(maxPrice));
  }

  if (joins.length) sql += ' ' + joins.join(' ');
  if (where.length) sql += ' WHERE ' + where.join(' AND ');

  if (sort === 'price_asc') sql += ` ORDER BY ${priceCol} ASC`;
  else if (sort === 'price_desc') sql += ` ORDER BY ${priceCol} DESC`;
  else if (sort === 'rating') sql += ' ORDER BY d.rating_avg DESC, d.review_count DESC';
  else sql += ' ORDER BY d.is_featured DESC, d.is_bestseller DESC, d.id ASC';

  let rows = (await db.all(sql, ...params)).map(hydrateDress);

  if (size && size !== 'all') {
    rows = rows.filter((d) => d.sizes.includes(size) && (d.size_stock[size] || 0) > 0);
  }
  if (color && color !== 'all') {
    rows = rows.filter((d) => d.colors.some((c) => c.toLowerCase().includes(color.toLowerCase())));
  }
  if (availableStart && availableEnd) {
    const filtered = [];
    for (const d of rows) {
      const targetSize = size && size !== 'all' ? size : null;
      const busy = await db.all(
        `SELECT bi.size, COUNT(*) as cnt
         FROM booking_items bi
         JOIN bookings b ON b.id = bi.booking_id
         WHERE bi.dress_id = ?
           AND b.status NOT IN ('CANCELLED', 'RETURNED', 'COMPLETED')
           AND bi.start_date <= ? AND bi.end_date >= ?
         GROUP BY bi.size`,
        d.id, availableEnd, availableStart
      );
      if (targetSize) {
        const used = busy.find((x) => x.size === targetSize)?.cnt || 0;
        if ((d.size_stock[targetSize] || 0) > used) filtered.push(d);
      } else if (d.sizes.some((sz) => (d.size_stock[sz] || 0) > (busy.find((x) => x.size === sz)?.cnt || 0))) {
        filtered.push(d);
      }
    }
    rows = filtered;
  }

  const designers = [...new Set((await db.all('SELECT DISTINCT designer FROM dresses WHERE COALESCE(is_active, 1) = 1 ORDER BY designer ASC')).map((r) => r.designer))];
  const occasions = [...new Set((await db.all('SELECT DISTINCT occasion FROM dresses WHERE COALESCE(is_active, 1) = 1 ORDER BY occasion ASC')).map((r) => r.occasion))];

  res.json({ dresses: rows, designers, occasions });
}));

router.get('/:idOrSlug', asyncHandler(async (req, res) => {
  const key = req.params.idOrSlug;
  const row = /^\d+$/.test(key)
    ? await db.get('SELECT * FROM dresses WHERE id = ?', Number(key))
    : await db.get('SELECT * FROM dresses WHERE slug = ?', key);

  if (!row) return res.status(404).json({ error: 'Outfit not found.' });
  const dress = hydrateDress(row);

  const bookedRanges = await db.all(
    `SELECT bi.size, bi.start_date, bi.end_date, bi.event_date, b.status
     FROM booking_items bi
     JOIN bookings b ON b.id = bi.booking_id
     WHERE bi.dress_id = ? AND b.status NOT IN ('CANCELLED', 'RETURNED', 'COMPLETED')
     ORDER BY bi.start_date ASC`,
    dress.id
  );

  const reviews = await db.all('SELECT * FROM reviews WHERE dress_id = ? ORDER BY created_at DESC', dress.id);

  const similar = (await db.all(
    `SELECT * FROM dresses WHERE id != ? AND COALESCE(is_active, 1) = 1 AND (category_slug = ? OR occasion = ?)
     ORDER BY is_featured DESC, rating_avg DESC LIMIT 4`,
    dress.id, dress.category_slug, dress.occasion
  )).map(hydrateDress);

  const partnerOutfit = dress.matching_partner_dress_id
    ? hydrateDress(await db.get('SELECT * FROM dresses WHERE id = ?', dress.matching_partner_dress_id))
    : null;

  res.json({ dress, bookedRanges, reviews, similar, partnerOutfit });
}));

router.post('/ai-recommend', asyncHandler(async (req, res) => {
  const { occasion = '', budgetMax = 40000, preferredColor = '', styleVibe = '', gender = 'all' } = req.body;
  const all = (await db.all('SELECT * FROM dresses WHERE COALESCE(is_active, 1) = 1'))
    .map(hydrateDress)
    .filter((d) => gender === 'all' || (d.gender || 'women').toLowerCase() === gender.toLowerCase() || (d.gender || '').toLowerCase() === 'unisex');
  const scored = all.map((d) => {
    let score = d.rating_avg * 10;
    const reasons = [];
    if (occasion && d.occasion.toLowerCase().includes(occasion.toLowerCase())) {
      score += 40;
      reasons.push(`Curated for ${d.occasion}`);
    }
    if (d.rental_price_3day <= Number(budgetMax || 50000)) {
      score += 20;
      reasons.push('Within your rental budget');
    } else {
      score -= 25;
    }
    if (preferredColor && d.colors.some((c) => c.toLowerCase().includes(preferredColor.toLowerCase()))) {
      score += 25;
      reasons.push(`Matches ${preferredColor} palette`);
    }
    if (styleVibe) {
      const hay = `${d.description} ${d.embroidery} ${d.fabric}`.toLowerCase();
      if (hay.includes(styleVibe.toLowerCase())) {
        score += 18;
        reasons.push(`Features ${styleVibe}`);
      }
    }
    if (reasons.length === 0) reasons.push('Top-rated atelier silhouette');
    return { ...d, match_score: Math.min(99, Math.round(score)), match_reasons: reasons };
  });

  scored.sort((a, b) => b.match_score - a.match_score);
  res.json({
    mode: 'HEURISTIC_CURATOR_PREVIEW',
    recommendations: scored.slice(0, 4),
  });
}));

export default router;

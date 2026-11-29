import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from '../db.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';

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
      return cb(new Error('Only JPG, PNG, and WEBP photos are permitted.'));
    }
    cb(null, true);
  },
});

const router = Router();

router.get('/dress/:dressId', asyncHandler(async (req, res) => {
  const reviews = await db.all('SELECT * FROM reviews WHERE dress_id = ? ORDER BY created_at DESC', req.params.dressId);
  res.json({ reviews });
}));

router.get('/recent', asyncHandler(async (_req, res) => {
  const reviews = await db.all(
    `SELECT r.*, d.name as dress_name, d.slug as dress_slug
     FROM reviews r
     JOIN dresses d ON d.id = r.dress_id
     ORDER BY r.created_at DESC
     LIMIT 8`
  );
  res.json({ reviews });
}));

router.post('/', requireAuth, upload.single('photo'), asyncHandler(async (req, res) => {
  const {
    dress_id,
    booking_id = null,
    rating_overall = 5,
    rating_quality = 5,
    rating_fit = 5,
    rating_delivery = 5,
    comment,
    photo_consent = 'false',
  } = req.body;

  if (!dress_id || !comment || !comment.trim()) {
    return res.status(400).json({ error: 'Dress ID and review comment are required.' });
  }
  const dressExists = await db.get('SELECT id FROM dresses WHERE id = ?', Number(dress_id));
  if (!dressExists) {
    return res.status(404).json({ error: 'Outfit not found.' });
  }
  const clampRating = (v) => Math.min(5, Math.max(1, Math.round(Number(v) || 5)));

  const consentBool = photo_consent === true || photo_consent === 'true' || photo_consent === '1';
  let photoUrl = null;
  if (req.file && consentBool) {
    if (process.env.VERCEL || process.env.INLINE_UPLOADS === 'true' || process.env.TURSO_DATABASE_URL) {
      photoUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    } else {
      const ext = path.extname(req.file.originalname) || '.jpg';
      const filename = `review-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
      fs.writeFileSync(path.join(uploadDir, filename), req.file.buffer);
      photoUrl = `/uploads/${filename}`;
    }
  }

  const resInsert = await db.run(
    `INSERT INTO reviews (
      dress_id, user_id, user_name, booking_id,
      rating_overall, rating_quality, rating_fit, rating_delivery,
      comment, photo_url, photo_consent, verified_rental
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    Number(dress_id), req.user.id, req.user.name, booking_id ? Number(booking_id) : null,
    clampRating(rating_overall), clampRating(rating_quality), clampRating(rating_fit), clampRating(rating_delivery),
    comment.trim(), photoUrl, consentBool ? 1 : 0
  );

  const stats = await db.get('SELECT AVG(rating_overall) as avg_r, COUNT(*) as cnt FROM reviews WHERE dress_id = ?', Number(dress_id));
  await db.run(
    'UPDATE dresses SET rating_avg = ?, review_count = ? WHERE id = ?',
    Number((stats.avg_r || 5).toFixed(1)),
    stats.cnt || 1,
    Number(dress_id)
  );

  const review = await db.get('SELECT * FROM reviews WHERE id = ?', resInsert.lastInsertRowid);
  res.status(201).json({ review });
}));

export default router;

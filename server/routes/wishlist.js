import { Router } from 'express';
import { db } from '../db.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';
import { hydrateDress } from './dresses.js';

const router = Router();

router.get('/', requireAuth, asyncHandler(async (req, res) => {
  const items = (await db.all(
    `SELECT d.* FROM wishlist w
     JOIN dresses d ON d.id = w.dress_id
     WHERE w.user_id = ?
     ORDER BY w.created_at DESC`,
    req.user.id
  )).map(hydrateDress);
  res.json({ wishlist: items });
}));

router.post('/toggle', requireAuth, asyncHandler(async (req, res) => {
  const { dress_id } = req.body;
  if (!dress_id) return res.status(400).json({ error: 'dress_id is required.' });
  const dress = await db.get('SELECT id FROM dresses WHERE id = ?', Number(dress_id));
  if (!dress) return res.status(404).json({ error: 'Outfit not found.' });
  const existing = await db.get('SELECT id FROM wishlist WHERE user_id = ? AND dress_id = ?', req.user.id, Number(dress_id));
  if (existing) {
    await db.run('DELETE FROM wishlist WHERE id = ?', existing.id);
    return res.json({ saved: false });
  }
  await db.run('INSERT INTO wishlist (user_id, dress_id) VALUES (?, ?)', req.user.id, Number(dress_id));
  return res.json({ saved: true });
}));

export default router;

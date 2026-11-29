import { Router } from 'express';
import { db } from '../db.js';
import { asyncHandler } from '../middleware/auth.js';

const router = Router();

router.get('/', asyncHandler(async (_req, res) => {
  const coupons = await db.all("SELECT * FROM coupons WHERE is_active = 1 AND valid_until >= date('now') ORDER BY id ASC");
  res.json({ coupons });
}));

router.post('/validate', asyncHandler(async (req, res) => {
  const { code, order_amount = 0 } = req.body;
  if (!code) return res.status(400).json({ error: 'Please enter a promo code.' });
  const coupon = await db.get("SELECT * FROM coupons WHERE UPPER(code) = UPPER(?) AND is_active = 1 AND valid_until >= date('now')", code.trim());
  if (!coupon) {
    return res.status(404).json({ error: 'Invalid or expired promo code.' });
  }
  if (Number(order_amount) < coupon.min_order) {
    return res.status(400).json({
      error: `Code ${coupon.code} requires a minimum rental value of ₹${coupon.min_order.toLocaleString('en-IN')}.`,
    });
  }
  const discount = coupon.discount_type === 'PERCENT'
    ? Math.min(coupon.max_discount, Math.round((Number(order_amount) * coupon.discount_value) / 100))
    : Math.min(coupon.discount_value, Number(order_amount));

  res.json({ coupon, discount });
}));

export default router;

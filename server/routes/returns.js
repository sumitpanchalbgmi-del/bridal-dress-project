import { Router } from 'express';
import { db } from '../db.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/my', requireAuth, asyncHandler(async (req, res) => {
  const returns = await db.all(
    `SELECT r.*, b.security_deposit, b.status as booking_status
     FROM returns r
     JOIN bookings b ON b.id = r.booking_id
     WHERE r.user_id = ?
     ORDER BY r.id DESC`,
    req.user.id
  );
  res.json({ returns });
}));

router.post('/schedule', requireAuth, asyncHandler(async (req, res) => {
  const { booking_id, return_mode = 'HOME_PICKUP', pickup_date, pickup_slot = '10:00 AM – 1:00 PM', collection_centre = null } = req.body;
  if (!booking_id || !pickup_date) {
    return res.status(400).json({ error: 'Booking ID and pickup/drop-off date are required.' });
  }

  const booking = await db.get('SELECT * FROM bookings WHERE id = ? AND user_id = ?', booking_id, req.user.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  if (booking.status === 'CANCELLED') {
    return res.status(400).json({ error: 'Cannot schedule a return for a cancelled booking.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pickup_date)) {
    return res.status(400).json({ error: 'Please select a valid pickup date.' });
  }
  if (return_mode === 'COLLECTION_CENTRE' && !collection_centre) {
    return res.status(400).json({ error: 'Please select a collection centre for drop-off.' });
  }

  const item = await db.get('SELECT MAX(end_date) as max_end FROM booking_items WHERE booking_id = ?', booking.id);
  let lateDays = 0;
  if (item?.max_end && pickup_date > item.max_end) {
    const diffMs = new Date(pickup_date) - new Date(item.max_end);
    lateDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }
  const lateFee = lateDays * 1500;
  const refundEstimate = Math.max(0, booking.security_deposit - lateFee);

  const existing = await db.get('SELECT id FROM returns WHERE booking_id = ?', booking.id);
  if (existing) {
    await db.run(
      `UPDATE returns
       SET return_mode = ?, pickup_date = ?, pickup_slot = ?, collection_centre = ?, late_days = ?, late_fee = ?, refund_amount = ?, status = 'SCHEDULED', updated_at = datetime('now')
       WHERE booking_id = ?`,
      return_mode, pickup_date, pickup_slot, collection_centre, lateDays, lateFee, refundEstimate, booking.id
    );
  } else {
    await db.run(
      `INSERT INTO returns (booking_id, booking_code, user_id, return_mode, pickup_date, pickup_slot, collection_centre, status, late_days, late_fee, refund_amount, refund_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'SCHEDULED', ?, ?, ?, 'PENDING')`,
      booking.id, booking.booking_code, req.user.id, return_mode, pickup_date, pickup_slot, collection_centre, lateDays, lateFee, refundEstimate
    );
  }

  await db.run("UPDATE bookings SET status = 'RETURN_SCHEDULED' WHERE id = ?", booking.id);
  const ret = await db.get('SELECT * FROM returns WHERE booking_id = ?', booking.id);
  res.status(201).json({ returnRecord: ret });
}));

export default router;

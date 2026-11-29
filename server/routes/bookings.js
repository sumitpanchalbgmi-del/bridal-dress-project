import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';

const router = Router();

function isValidIsoDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function resolveDurationDays(startDate, endDate, requestedDuration = 3) {
  if (isValidIsoDate(startDate) && isValidIsoDate(endDate)) {
    const diffDays = Math.round((new Date(`${endDate}T00:00:00Z`) - new Date(`${startDate}T00:00:00Z`)) / 86400000) + 1;
    if (diffDays > 7) return { error: 'Maximum online rental duration is 7 days. Contact concierge for extended bookings.' };
    if (diffDays >= 6) return { days: 7 };
    if (diffDays >= 4) return { days: 5 };
    return { days: 3 };
  }
  const d = Number(requestedDuration);
  if (d >= 7) return { days: 7 };
  if (d >= 5) return { days: 5 };
  return { days: 3 };
}

function getRentalPriceForDuration(dress, durationDays) {
  const d = Number(durationDays);
  if (d >= 7) return dress.rental_price_7day;
  if (d >= 5) return dress.rental_price_5day;
  return dress.rental_price_3day;
}

async function checkDateOverlap(runner, { dressId, size, startDate, endDate }) {
  const dress = await runner.get('SELECT id, name, size_stock_json FROM dresses WHERE id = ?', dressId);
  if (!dress) return { error: 'Dress not found', status: 404 };
  const stockMap = JSON.parse(dress.size_stock_json || '{}');
  const totalStock = Number(stockMap[size] || 0);
  if (totalStock <= 0) {
    return { available: false, reason: `Size ${size} is currently unavailable for ${dress.name}.`, conflicts: [] };
  }

  const conflicts = await runner.all(
    `SELECT b.booking_code, bi.start_date, bi.end_date
     FROM booking_items bi
     JOIN bookings b ON b.id = bi.booking_id
     WHERE bi.dress_id = ? AND bi.size = ?
       AND b.status NOT IN ('CANCELLED', 'RETURNED', 'COMPLETED')
       AND bi.start_date <= ? AND bi.end_date >= ?`,
    dressId, size, endDate, startDate
  );

  const remaining = totalStock - conflicts.length;
  return {
    available: remaining > 0,
    remaining: Math.max(0, remaining),
    totalStock,
    conflicts,
    reason: remaining > 0
      ? `${remaining} piece(s) available in Size ${size} for ${startDate} to ${endDate}.`
      : `Size ${size} is already booked during ${startDate} – ${endDate}. Please choose alternate dates or another size.`,
  };
}

router.post('/check-availability', asyncHandler(async (req, res) => {
  const { dress_id, size, start_date, end_date } = req.body;
  if (!dress_id || !size || !start_date || !end_date) {
    return res.status(400).json({ error: 'dress_id, size, start_date, and end_date are required.' });
  }
  if (!isValidIsoDate(start_date) || !isValidIsoDate(end_date)) {
    return res.status(400).json({ error: 'Dates must be valid YYYY-MM-DD dates.' });
  }
  if (start_date < getTodayIso()) {
    return res.status(400).json({ error: 'Rental start date cannot be in the past.' });
  }
  if (end_date < start_date) {
    return res.status(400).json({ error: 'Return date must be on or after the rental start date.' });
  }
  const span = resolveDurationDays(start_date, end_date);
  if (span.error) {
    return res.status(400).json({ error: span.error });
  }
  const result = await checkDateOverlap(db, { dressId: Number(dress_id), size, startDate: start_date, endDate: end_date });
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result);
}));

router.post('/quote', asyncHandler(async (req, res) => {
  const { items = [], coupon_code = '', delivery_type = 'SCHEDULED', pincode = '' } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart items are required to calculate a quote.' });
  }

  let subtotalRental = 0;
  let stylingTotal = 0;
  let securityDeposit = 0;

  for (const item of items) {
    const dress = await db.get('SELECT * FROM dresses WHERE id = ? AND COALESCE(is_active, 1) = 1', item.dress_id);
    if (!dress) return res.status(404).json({ error: `Dress #${item.dress_id} not found.` });
    const qty = Math.min(5, Math.max(1, Math.round(Number(item.quantity || 1))));
    const resolved = resolveDurationDays(item.start_date, item.end_date, item.duration_days || 3);
    if (resolved.error) return res.status(400).json({ error: resolved.error });
    const unitRental = getRentalPriceForDuration(dress, resolved.days);
    subtotalRental += unitRental * qty;
    securityDeposit += dress.security_deposit * qty;
    const addons = Array.isArray(item.styling_addons) ? item.styling_addons : [];
    for (const addon of addons) {
      stylingTotal += Number(addon.price || 0);
    }
  }

  let deliveryFee = 0;
  if (pincode) {
    const zone = await db.get('SELECT * FROM delivery_zones WHERE pincode = ?', String(pincode).trim());
    if (zone) {
      if (delivery_type === 'EXPRESS_30MIN') deliveryFee = zone.express_fee;
      else if (delivery_type === 'SAME_DAY') deliveryFee = zone.same_day_fee;
      else deliveryFee = 0;
    } else if (delivery_type === 'SAME_DAY') {
      deliveryFee = 299;
    }
  }

  let discountAmount = 0;
  let appliedCoupon = null;
  if (coupon_code) {
    const coupon = await db.get("SELECT * FROM coupons WHERE UPPER(code) = UPPER(?) AND is_active = 1 AND valid_until >= date('now')", coupon_code.trim());
    if (coupon && subtotalRental >= coupon.min_order) {
      if (coupon.discount_type === 'PERCENT') {
        discountAmount = Math.min(coupon.max_discount, Math.round((subtotalRental * coupon.discount_value) / 100));
      } else {
        discountAmount = Math.min(coupon.discount_value, subtotalRental);
      }
      appliedCoupon = coupon;
    }
  }

  const totalPayable = Math.max(0, subtotalRental + stylingTotal + securityDeposit + deliveryFee - discountAmount);

  res.json({
    subtotal_rental: subtotalRental,
    styling_total: stylingTotal,
    security_deposit: securityDeposit,
    delivery_fee: deliveryFee,
    discount_amount: discountAmount,
    applied_coupon: appliedCoupon,
    total_payable: totalPayable,
  });
}));

router.get('/payment-config', (_req, res) => {
  const razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  res.json({
    razorpayConfigured,
    razorpayKeyId: razorpayConfigured ? process.env.RAZORPAY_KEY_ID : null,
    mode: razorpayConfigured ? 'LIVE_RAZORPAY' : 'SANDBOX_DEMO',
    notice: razorpayConfigured
      ? 'Live Razorpay Checkout enabled.'
      : 'Razorpay API keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured. Bookings created here are saved in Sandbox Demo Mode (not real financial captures).',
  });
});

router.post('/', requireAuth, asyncHandler(async (req, res) => {
  const {
    items = [],
    payment_method = 'UPI',
    coupon_code = '',
    delivery_type = 'SCHEDULED',
    delivery_address = {},
    pickup_centre = null,
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Please add at least one dress to book.' });
  }
  if (!['UPI', 'CARD', 'NETBANKING', 'RAZORPAY'].includes(payment_method)) {
    return res.status(400).json({ error: 'Unsupported payment method.' });
  }
  if (delivery_type !== 'PICKUP' && (!delivery_address?.full_name || !delivery_address?.line1 || !delivery_address?.pincode)) {
    return res.status(400).json({ error: 'Delivery address with name, street address, and PIN code is required.' });
  }

  const razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

  try {
    const txOut = await db.transaction(async (tx) => {
      let subtotalRental = 0;
      let stylingTotal = 0;
      let securityDeposit = 0;
      const preparedItems = [];
      const todayIso = getTodayIso();

      for (const item of items) {
        if (!item.dress_id || !item.size || !item.start_date || !item.end_date || !item.event_date) {
          return { errStatus: 400, errBody: { error: 'Each dress must include size, event date, start date, and return date.' } };
        }
        if (!isValidIsoDate(item.start_date) || !isValidIsoDate(item.end_date) || !isValidIsoDate(item.event_date)) {
          return { errStatus: 400, errBody: { error: 'Invalid date format. Please use valid YYYY-MM-DD dates.' } };
        }
        if (item.start_date < todayIso || item.event_date < todayIso) {
          return { errStatus: 400, errBody: { error: 'Rental start date and event date cannot be in the past.' } };
        }
        if (item.end_date < item.start_date) {
          return { errStatus: 400, errBody: { error: 'Return date cannot be earlier than rental start date.' } };
        }

        const resolvedDur = resolveDurationDays(item.start_date, item.end_date, item.duration_days || 3);
        if (resolvedDur.error) {
          return { errStatus: 400, errBody: { error: resolvedDur.error } };
        }
        const qty = Math.min(5, Math.max(1, Math.round(Number(item.quantity || 1))));

        const availability = await checkDateOverlap(tx, {
          dressId: Number(item.dress_id),
          size: item.size,
          startDate: item.start_date,
          endDate: item.end_date,
        });

        const sameCartConflicts = preparedItems.filter(
          (pi) => pi.dress_id === Number(item.dress_id) && pi.size === item.size && pi.start_date <= item.end_date && pi.end_date >= item.start_date
        ).length;

        if (!availability.available || (availability.remaining - sameCartConflicts) < qty) {
          return {
            errStatus: 409,
            errBody: {
              error: availability.reason || `Not enough stock in Size ${item.size} for overlapping cart dates.`,
              conflicts: availability.conflicts,
            },
          };
        }

        const dress = await tx.get('SELECT * FROM dresses WHERE id = ? AND COALESCE(is_active, 1) = 1', item.dress_id);
        if (!dress) {
          return { errStatus: 404, errBody: { error: `Outfit #${item.dress_id} is no longer available.` } };
        }
        const images = JSON.parse(dress.images_json || '[]');
        const rentalPrice = getRentalPriceForDuration(dress, resolvedDur.days);
        const addons = Array.isArray(item.styling_addons) ? item.styling_addons : [];
        const itemStyling = addons.reduce((acc, a) => acc + Number(a.price || 0), 0);

        if (delivery_type === 'EXPRESS_30MIN') {
          const hubs = JSON.parse(dress.express_hub_pincodes_json || '[]');
          const zone = await tx.get('SELECT * FROM delivery_zones WHERE pincode = ?', String(delivery_address.pincode || '').trim());
          if (!zone || !zone.express_30min_supported || !zone.partner_available || !hubs.includes(zone.pincode)) {
            return {
              errStatus: 400,
              errBody: {
                error: `30-minute express delivery is unavailable for ${dress.name} at PIN ${delivery_address.pincode}. Please select Same-Day, Scheduled Delivery, or Hub Pickup.`,
              },
            };
          }
        }

        subtotalRental += rentalPrice * qty;
        stylingTotal += itemStyling;
        securityDeposit += dress.security_deposit * qty;

        for (let qIdx = 0; qIdx < qty; qIdx += 1) {
          preparedItems.push({
            dress_id: dress.id,
            dress_name: dress.name,
            dress_image: images[0] || '',
            size: item.size,
            color: item.color || JSON.parse(dress.colors_json || '[]')[0] || 'Signature',
            event_date: item.event_date,
            start_date: item.start_date,
            end_date: item.end_date,
            duration_days: resolvedDur.days,
            rental_price: rentalPrice,
            security_deposit: dress.security_deposit,
            custom_measurements: item.custom_measurements || {},
            styling_addons: qIdx === 0 ? addons : [],
          });
        }
      }

      let deliveryFee = 0;
      let deliveryEta = 'Scheduled 1 day prior to rental start';
      if (delivery_type === 'EXPRESS_30MIN') {
        deliveryFee = 499;
        deliveryEta = 'Within 30 minutes (Verified Hub Stock & Partner Active)';
      } else if (delivery_type === 'SAME_DAY') {
        deliveryFee = 249;
        deliveryEta = 'Same-day courier slot (4–6 hours)';
      } else if (delivery_type === 'PICKUP') {
        deliveryFee = 0;
        deliveryEta = `Ready for pickup at ${pickup_centre || 'Selected Atelier'}`;
      }

      let discountAmount = 0;
      let validCouponCode = null;
      if (coupon_code) {
        const coupon = await tx.get("SELECT * FROM coupons WHERE UPPER(code) = UPPER(?) AND is_active = 1 AND valid_until >= date('now')", coupon_code.trim());
        if (coupon && subtotalRental >= coupon.min_order) {
          discountAmount = coupon.discount_type === 'PERCENT'
            ? Math.min(coupon.max_discount, Math.round((subtotalRental * coupon.discount_value) / 100))
            : Math.min(coupon.discount_value, subtotalRental);
          validCouponCode = coupon.code;
        }
      }

      const totalPayable = Math.max(0, subtotalRental + stylingTotal + securityDeposit + deliveryFee - discountAmount);
      const bookingCode = `NZ-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const status = razorpayConfigured ? 'PENDING_PAYMENT' : 'CONFIRMED_SANDBOX';
      const paymentMode = razorpayConfigured ? 'LIVE_RAZORPAY' : 'SANDBOX_DEMO';
      const paymentStatus = razorpayConfigured ? 'PENDING' : 'PAID_SANDBOX';

      const bRes = await tx.run(
        `INSERT INTO bookings (
          booking_code, user_id, status, payment_method, payment_mode, payment_status,
          subtotal_rental, styling_total, security_deposit, delivery_fee, discount_amount, coupon_code,
          total_payable, delivery_type, delivery_address_json, pickup_centre, delivery_eta, delivery_partner_note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        bookingCode, req.user.id, status, payment_method, paymentMode, paymentStatus,
        subtotalRental, stylingTotal, securityDeposit, deliveryFee, discountAmount, validCouponCode,
        totalPayable, delivery_type, JSON.stringify(delivery_address), pickup_centre, deliveryEta,
        'Queued for atelier steam-press & 12-point quality check'
      );

      for (const pi of preparedItems) {
        await tx.run(
          `INSERT INTO booking_items (
            booking_id, dress_id, dress_name, dress_image, size, color,
            event_date, start_date, end_date, duration_days, rental_price, security_deposit,
            custom_measurements_json, styling_addons_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          bRes.lastInsertRowid, pi.dress_id, pi.dress_name, pi.dress_image, pi.size, pi.color,
          pi.event_date, pi.start_date, pi.end_date, pi.duration_days, pi.rental_price, pi.security_deposit,
          JSON.stringify(pi.custom_measurements), JSON.stringify(pi.styling_addons)
        );
      }

      const earnedPoints = Math.max(50, Math.floor(subtotalRental / 100));
      await tx.run('UPDATE users SET loyalty_points = loyalty_points + ? WHERE id = ?', earnedPoints, req.user.id);

      const booking = await tx.get('SELECT * FROM bookings WHERE id = ?', bRes.lastInsertRowid);
      const bookedItems = await tx.all('SELECT * FROM booking_items WHERE booking_id = ?', bRes.lastInsertRowid);
      return { booking, bookedItems, earnedPoints };
    });

    if (txOut.errStatus) {
      return res.status(txOut.errStatus).json(txOut.errBody);
    }

    return res.status(201).json({
      booking: {
        ...txOut.booking,
        delivery_address: JSON.parse(txOut.booking.delivery_address_json || '{}'),
        items: txOut.bookedItems.map((it) => ({
          ...it,
          custom_measurements: JSON.parse(it.custom_measurements_json || '{}'),
          styling_addons: JSON.parse(it.styling_addons_json || '[]'),
        })),
      },
      earnedPoints: txOut.earnedPoints,
      isSandbox: !razorpayConfigured,
    });
  } catch (err) {
    console.error('[Booking Create Error]', err);
    return res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'Could not complete booking. Please try again.' : err.message });
  }
}));

router.get('/my', requireAuth, asyncHandler(async (req, res) => {
  const rows = await db.all('SELECT * FROM bookings WHERE user_id = ? ORDER BY id DESC', req.user.id);
  const bookings = [];
  for (const b of rows) {
    const items = (await db.all('SELECT * FROM booking_items WHERE booking_id = ?', b.id)).map((it) => ({
      ...it,
      custom_measurements: JSON.parse(it.custom_measurements_json || '{}'),
      styling_addons: JSON.parse(it.styling_addons_json || '[]'),
    }));
    const returnInfo = (await db.get('SELECT * FROM returns WHERE booking_id = ?', b.id)) || null;
    bookings.push({
      ...b,
      delivery_address: JSON.parse(b.delivery_address_json || '{}'),
      items,
      returnInfo,
    });
  }
  res.json({ bookings });
}));

router.get('/track/:bookingCode', asyncHandler(async (req, res) => {
  const b = await db.get('SELECT * FROM bookings WHERE UPPER(booking_code) = UPPER(?)', req.params.bookingCode.trim());
  if (!b) return res.status(404).json({ error: 'No booking found with that booking ID.' });
  const items = await db.all('SELECT dress_name, dress_image, size, start_date, end_date, event_date FROM booking_items WHERE booking_id = ?', b.id);
  const returnInfo = (await db.get('SELECT * FROM returns WHERE booking_id = ?', b.id)) || null;
  const addr = JSON.parse(b.delivery_address_json || '{}');
  res.json({
    booking: {
      booking_code: b.booking_code,
      status: b.status,
      delivery_type: b.delivery_type,
      delivery_eta: b.delivery_eta,
      delivery_partner_note: b.delivery_partner_note,
      pickup_centre: b.pickup_centre,
      city: addr.city || '',
      pincode: addr.pincode || '',
      created_at: b.created_at,
      items,
      returnInfo,
    },
  });
}));

router.post('/razorpay/create-order', requireAuth, asyncHandler(async (req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return res.status(501).json({ error: 'Razorpay API keys are not configured.' });
  }
  const { booking_id } = req.body;
  const booking = await db.get('SELECT * FROM bookings WHERE id = ? AND user_id = ?', booking_id, req.user.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(booking.total_payable * 100),
      currency: 'INR',
      receipt: booking.booking_code,
    }),
  });
  const order = await rzpRes.json();
  if (!rzpRes.ok) {
    return res.status(502).json({ error: order.error?.description || 'Failed to create Razorpay order.' });
  }
  await db.run('UPDATE bookings SET razorpay_order_id = ? WHERE id = ?', order.id, booking.id);
  return res.json({ order, keyId });
}));

router.post('/razorpay/verify', requireAuth, asyncHandler(async (req, res) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return res.status(501).json({ error: 'Razorpay API secret is not configured.' });
  }
  const { booking_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const booking = await db.get('SELECT * FROM bookings WHERE id = ? AND user_id = ?', booking_id, req.user.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  const expectedSig = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expectedSig !== razorpay_signature) {
    return res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
  }

  await db.run("UPDATE bookings SET status = 'CONFIRMED', payment_status = 'PAID', razorpay_order_id = ? WHERE id = ?", razorpay_order_id, booking.id);
  return res.json({ ok: true, booking: await db.get('SELECT * FROM bookings WHERE id = ?', booking.id) });
}));

router.patch('/:id/cancel', requireAuth, asyncHandler(async (req, res) => {
  const booking = await db.get('SELECT * FROM bookings WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  if (!['CONFIRMED_SANDBOX', 'CONFIRMED', 'PENDING_PAYMENT', 'PREPARING'].includes(booking.status)) {
    return res.status(400).json({ error: 'This booking has already been dispatched or completed and cannot be cancelled online.' });
  }
  await db.run("UPDATE bookings SET status = 'CANCELLED', delivery_partner_note = 'Cancelled by customer' WHERE id = ?", booking.id);
  return res.json({ ok: true, booking: await db.get('SELECT * FROM bookings WHERE id = ?', booking.id) });
}));

export default router;

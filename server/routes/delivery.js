import { Router } from 'express';
import { db } from '../db.js';
import { asyncHandler } from '../middleware/auth.js';

const router = Router();

router.get('/centres', asyncHandler(async (_req, res) => {
  const centres = await db.all('SELECT * FROM collection_centres ORDER BY id ASC');
  res.json({
    centres,
    googleMapsConfigured: Boolean(process.env.GOOGLE_MAPS_API_KEY),
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || null,
  });
}));

router.get('/check-pincode', asyncHandler(async (req, res) => {
  const pincode = String(req.query.pincode || '').trim();
  const dressId = req.query.dressId ? Number(req.query.dressId) : null;

  if (!/^\d{6}$/.test(pincode)) {
    return res.status(400).json({ error: 'Please enter a valid 6-digit Indian PIN code.' });
  }

  const zone = await db.get('SELECT * FROM delivery_zones WHERE pincode = ?', pincode);
  const centres = await db.all('SELECT * FROM collection_centres');

  if (!zone) {
    return res.json({
      pincode,
      serviceable: true,
      city: 'Pan-India Courier Zone',
      area: 'Standard Bridal Logistics',
      hub_name: 'Central Atelier Dispatch',
      express_30min_available: false,
      express_reason: '30-minute express delivery is available only in select Delhi NCR, Mumbai & Bengaluru flagship PIN codes with active partner & hub stock.',
      same_day_available: false,
      scheduled_available: true,
      scheduled_eta: 'Guaranteed arrival 1 day prior to your rental start date',
      fees: { express: null, same_day: null, scheduled: 0, pickup: 0 },
      nearest_centres: centres.slice(0, 2),
      googleMapsConfigured: Boolean(process.env.GOOGLE_MAPS_API_KEY),
    });
  }

  let stockAtHub = true;
  if (dressId) {
    const dress = await db.get('SELECT express_hub_pincodes_json FROM dresses WHERE id = ?', dressId);
    if (dress) {
      const hubs = JSON.parse(dress.express_hub_pincodes_json || '[]');
      stockAtHub = hubs.includes(pincode);
    }
  }

  const expressAvailable = Boolean(zone.express_30min_supported && zone.partner_available && stockAtHub);
  let expressReason = '';
  if (!zone.express_30min_supported) {
    expressReason = `30-min express is not active in ${zone.city} yet.`;
  } else if (!zone.partner_available) {
    expressReason = `All express riders at ${zone.hub_name} are currently occupied. Same-day courier is available.`;
  } else if (!stockAtHub) {
    expressReason = 'Selected outfit is stored at another city atelier and requires scheduled inter-hub transfer.';
  } else {
    expressReason = `In stock at ${zone.hub_name} with verified express rider available now!`;
  }

  res.json({
    pincode: zone.pincode,
    serviceable: true,
    city: zone.city,
    area: zone.area,
    hub_name: zone.hub_name,
    coordinates: { lat: zone.lat, lng: zone.lng },
    express_30min_available: expressAvailable,
    express_reason: expressReason,
    same_day_available: Boolean(zone.same_day_supported),
    scheduled_available: true,
    scheduled_eta: `Delivered ${zone.standard_days} day(s) before event or on chosen date`,
    fees: {
      express: expressAvailable ? zone.express_fee : null,
      same_day: zone.same_day_supported ? zone.same_day_fee : null,
      scheduled: zone.scheduled_fee,
      pickup: 0,
    },
    nearest_centres: centres.filter((c) => c.city === zone.city).length
      ? centres.filter((c) => c.city === zone.city)
      : centres.slice(0, 2),
    googleMapsConfigured: Boolean(process.env.GOOGLE_MAPS_API_KEY),
  });
}));

export default router;

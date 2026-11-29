import { Router } from 'express';
import { db } from '../db.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';

const router = Router();

const FAQS = [
  {
    q: 'How does the refundable security deposit work?',
    a: 'Every rental includes a clearly stated refundable security deposit. Once your outfit is returned and passes our 12-point quality inspection (usually within 24–48 hours), 100% of your deposit is refunded back to your original payment method.',
  },
  {
    q: 'When is 30-minute express delivery available?',
    a: '30-minute express delivery appears automatically when your delivery PIN code is in an active flagship hub zone (select South Delhi, Bandra Mumbai, and Central Bengaluru PINs), the chosen outfit is stocked locally at that hub, and an express delivery partner is available.',
  },
  {
    q: 'What if the dress needs minor size adjustments?',
    a: 'Every Noor & Zari booking includes complimentary reversible margin tailoring up to 1.5 inches based on your Smart Size profile. You can also book a complimentary trial fitting at our collection centres.',
  },
  {
    q: 'Do I need to dry-clean the dress before returning?',
    a: 'Never! Professional French dry-cleaning, steaming, and sanitization are included in your rental price. Simply pack the garment and accessories back into our signature garment bag for pickup.',
  },
  {
    q: 'What happens if an outfit is damaged or returned late?',
    a: 'Minor wear and tear (like hemline dust) is completely covered. Late returns incur ₹1,500 per extra day, and repairable damage is assessed transparently against the security deposit.',
  },
  {
    q: 'How do you prevent double booking for my wedding dates?',
    a: 'Our booking engine locks size-level inventory inside an atomic database transaction the moment a reservation is confirmed, blocking overlapping dates automatically.',
  },
];

router.get('/faqs', (_req, res) => {
  res.json({ faqs: FAQS });
});

router.get('/my-tickets', requireAuth, asyncHandler(async (req, res) => {
  const tickets = await db.all('SELECT * FROM support_tickets WHERE user_id = ? ORDER BY id DESC', req.user.id);
  res.json({ tickets });
}));

router.post('/tickets', asyncHandler(async (req, res) => {
  const { name, email, category = 'General Assistance', subject, message } = req.body;
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: 'Name, email, subject, and message are required.' });
  }
  const ticketCode = `SUP-${Math.floor(1000 + Math.random() * 9000)}`;
  const resInsert = await db.run(
    `INSERT INTO support_tickets (ticket_code, user_id, name, email, category, subject, message, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN')`,
    ticketCode, req.user?.id || null, name.trim(), email.trim(), category, subject.trim(), message.trim()
  );

  const ticket = await db.get('SELECT * FROM support_tickets WHERE id = ?', resInsert.lastInsertRowid);
  res.status(201).json({ ticket });
}));

router.post('/chat', (req, res) => {
  const message = String(req.body.message || '').toLowerCase();
  let reply = 'Thank you for reaching out to Noor & Zari Concierge! Our bridal stylists can assist with sizing, 30-min express PIN checks, makeup bookings, and custom fittings. You can also generate a support ticket below or connect on WhatsApp.';
  if (message.includes('size') || message.includes('fit') || message.includes('alter')) {
    reply = 'Use our Smart Size Check on any dress page to enter Bust, Waist, Hip & Height measurements for an instant XS–XXL recommendation. Complimentary reversible 1.5-inch tailoring is included!';
  } else if (message.includes('30') || message.includes('express') || message.includes('delivery')) {
    reply = '30-minute express delivery is shown automatically on checkout & Track Delivery when your PIN code, local hub stock, and rider availability match (e.g. 110024, 400050, 560001).';
  } else if (message.includes('deposit') || message.includes('refund') || message.includes('return')) {
    reply = 'Your refundable security deposit is returned within 24–48 hours after pickup and inspection. Schedule a home pickup or collection centre drop-off anytime from the Return & Pickup page.';
  } else if (message.includes('makeup') || message.includes('jewel')) {
    reply = 'You can add Bridal/Party Makeup, Hairstyle Consultation, Kundan/Polki Jewellery Rental, and Dupatta Draping right inside the "Complete Your Look" panel while booking.';
  }
  res.json({ reply, timestamp: new Date().toISOString() });
});

router.post('/newsletter', asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  await db.run('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)', email);
  res.status(201).json({ message: 'Welcome to the Noor & Zari Private Trousseau List!' });
}));

export default router;

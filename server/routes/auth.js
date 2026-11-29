import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { asyncHandler, requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

function formatUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    auth_provider: u.auth_provider,
    loyalty_points: u.loyalty_points,
    referral_code: u.referral_code,
    membership_tier: u.membership_tier,
    created_at: u.created_at,
  };
}

function computeRecommendedSize({ bust, waist, hip }) {
  const b = Number(bust) || 34;
  const w = Number(waist) || 28;
  const h = Number(hip) || 37;
  if (b <= 32 && w <= 25 && h <= 35) return 'XS';
  if (b <= 34 && w <= 27 && h <= 37) return 'S';
  if (b <= 36 && w <= 29.5 && h <= 39.5) return 'M';
  if (b <= 38.5 && w <= 32 && h <= 42) return 'L';
  if (b <= 41 && w <= 35 && h <= 45) return 'XL';
  return 'XXL';
}

router.post('/register', asyncHandler(async (req, res) => {
  try {
    const { name, email, phone = '', password, referral_code_used = '' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const existing = await db.get('SELECT id FROM users WHERE email = ?', normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const hash = bcrypt.hashSync(password, 10);
    const refCode = `${name.replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'NOOR'}${Math.floor(1000 + Math.random() * 9000)}`;
    const initialPoints = referral_code_used ? 500 : 250;

    const result = await db.run(
      `INSERT INTO users (name, email, phone, password_hash, role, auth_provider, loyalty_points, referral_code, referred_by)
       VALUES (?, ?, ?, ?, 'customer', 'local', ?, ?, ?)`,
      name.trim(), normalizedEmail, phone.trim(), hash, initialPoints, refCode, referral_code_used || null
    );

    const user = await db.get('SELECT * FROM users WHERE id = ?', result.lastInsertRowid);
    const token = signToken({ id: user.id, email: user.email, role: user.role, name: user.name });
    return res.status(201).json({ token, user: formatUser(user) });
  } catch (err) {
    console.error('[Auth Register Error]', err);
    return res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'Registration failed. Please try again.' : err.message });
  }
}));

router.post('/login', asyncHandler(async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const user = await db.get('SELECT * FROM users WHERE email = ?', email.trim().toLowerCase());
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const token = signToken({ id: user.id, email: user.email, role: user.role, name: user.name });
    return res.json({ token, user: formatUser(user) });
  } catch (err) {
    console.error('[Auth Login Error]', err);
    return res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'Sign in failed. Please try again.' : err.message });
  }
}));

router.get('/google/status', (_req, res) => {
  const configured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  res.json({
    configured,
    mode: configured ? 'LIVE_OAUTH' : 'INTEGRATION_PREVIEW',
    authUrl: configured ? '/api/auth/google' : null,
    message: configured
      ? 'Google OAuth 2.0 is configured.'
      : 'Google OAuth requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server environment. Use email login or create a local account to continue.',
  });
});

router.get('/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return res.status(501).json({ error: 'Google OAuth is not configured on this server.' });
  }
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const redirectUri = `${baseUrl}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get('/google/callback', asyncHandler(async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const frontendUrl = (process.env.FRONTEND_URL || baseUrl).replace(/\/+$/, '');
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  if (!clientId || !clientSecret || !req.query.code) {
    return res.redirect(`${frontendUrl}/auth?error=google_oauth_failed`);
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(req.query.code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return res.redirect(`${frontendUrl}/auth?error=google_token_exchange_failed`);
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await userRes.json();
    if (!profile.email) {
      return res.redirect(`${frontendUrl}/auth?error=google_email_missing`);
    }

    const email = profile.email.toLowerCase();
    let user = await db.get('SELECT * FROM users WHERE email = ?', email);
    if (!user) {
      const refCode = `${(profile.name || 'NOOR').replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'NOOR'}${Math.floor(1000 + Math.random() * 9000)}`;
      const randomPassHash = bcrypt.hashSync(Math.random().toString(36), 8);
      const r = await db.run(
        `INSERT INTO users (name, email, phone, password_hash, role, auth_provider, loyalty_points, referral_code)
         VALUES (?, ?, '', ?, 'customer', 'google', 250, ?)`,
        profile.name || email.split('@')[0], email, randomPassHash, refCode
      );
      user = await db.get('SELECT * FROM users WHERE id = ?', r.lastInsertRowid);
    }

    const token = signToken({ id: user.id, email: user.email, role: user.role, name: user.name });
    return res.redirect(`${frontendUrl}/auth?token=${encodeURIComponent(token)}`);
  } catch {
    return res.redirect(`${frontendUrl}/auth?error=google_oauth_error`);
  }
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await db.get('SELECT * FROM users WHERE id = ?', req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const addresses = await db.all('SELECT * FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', user.id);
  const measurements = (await db.get('SELECT * FROM user_measurements WHERE user_id = ?', user.id)) || null;
  const checklist = await db.all('SELECT * FROM wedding_checklist WHERE user_id = ? ORDER BY id ASC', user.id);
  return res.json({ user: formatUser(user), addresses, measurements, checklist });
}));

router.put('/me', requireAuth, asyncHandler(async (req, res) => {
  const { name, phone } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required.' });
  await db.run('UPDATE users SET name = ?, phone = ? WHERE id = ?', name.trim(), (phone || '').trim(), req.user.id);
  const user = await db.get('SELECT * FROM users WHERE id = ?', req.user.id);
  res.json({ user: formatUser(user) });
}));

router.put('/password', requireAuth, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Current password and a new password (min 6 characters) are required.' });
  }
  const user = await db.get('SELECT * FROM users WHERE id = ?', req.user.id);
  if (!user || !bcrypt.compareSync(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  const nextHash = bcrypt.hashSync(newPassword, 10);
  await db.run('UPDATE users SET password_hash = ? WHERE id = ?', nextHash, req.user.id);
  res.json({ ok: true, message: 'Password updated successfully.' });
}));

router.post('/addresses', requireAuth, asyncHandler(async (req, res) => {
  const { label = 'Home', full_name, phone, line1, line2 = '', city, state, pincode, is_default = false } = req.body;
  if (!full_name || !phone || !line1 || !city || !state || !pincode) {
    return res.status(400).json({ error: 'Please complete all required address fields.' });
  }
  if (is_default) {
    await db.run('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?', req.user.id);
  }
  const result = await db.run(
    `INSERT INTO user_addresses (user_id, label, full_name, phone, line1, line2, city, state, pincode, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    req.user.id, label, full_name, phone, line1, line2, city, state, pincode, is_default ? 1 : 0
  );
  const address = await db.get('SELECT * FROM user_addresses WHERE id = ?', result.lastInsertRowid);
  res.status(201).json({ address });
}));

router.delete('/addresses/:id', requireAuth, asyncHandler(async (req, res) => {
  await db.run('DELETE FROM user_addresses WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  res.json({ ok: true });
}));

router.put('/measurements', requireAuth, asyncHandler(async (req, res) => {
  const { bust, waist, hip, shoulder, height_cm, dress_length = 'Standard Floor Length', fit_notes = '' } = req.body;
  const recommended_size = computeRecommendedSize({ bust, waist, hip });
  const existing = await db.get('SELECT id FROM user_measurements WHERE user_id = ?', req.user.id);
  if (existing) {
    await db.run(
      `UPDATE user_measurements
       SET bust = ?, waist = ?, hip = ?, shoulder = ?, height_cm = ?, dress_length = ?, recommended_size = ?, fit_notes = ?, updated_at = datetime('now')
       WHERE user_id = ?`,
      bust || null, waist || null, hip || null, shoulder || null, height_cm || null, dress_length, recommended_size, fit_notes, req.user.id
    );
  } else {
    await db.run(
      `INSERT INTO user_measurements (user_id, bust, waist, hip, shoulder, height_cm, dress_length, recommended_size, fit_notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      req.user.id, bust || null, waist || null, hip || null, shoulder || null, height_cm || null, dress_length, recommended_size, fit_notes
    );
  }
  const measurements = await db.get('SELECT * FROM user_measurements WHERE user_id = ?', req.user.id);
  res.json({ measurements, recommended_size });
}));

router.post('/size-recommend', (req, res) => {
  const { bust, waist, hip, height_cm } = req.body;
  const recommended_size = computeRecommendedSize({ bust, waist, hip });
  const h = Number(height_cm) || 163;
  const recommended_length = h < 158 ? 'Petite (54–55 in)' : h <= 170 ? 'Standard Floor Length (57–58 in)' : 'Tall Couture (60–62 in)';
  res.json({
    recommended_size,
    recommended_length,
    alteration_note: 'Complimentary reversible margin tailoring up to 1.5 inches included before dispatch.',
  });
});

router.post('/checklist', requireAuth, asyncHandler(async (req, res) => {
  const { title, occasion = 'Wedding', due_date = '' } = req.body;
  if (!title) return res.status(400).json({ error: 'Checklist title required.' });
  const resInsert = await db.run('INSERT INTO wedding_checklist (user_id, title, occasion, due_date, completed) VALUES (?, ?, ?, ?, 0)', req.user.id, title, occasion, due_date);
  const item = await db.get('SELECT * FROM wedding_checklist WHERE id = ?', resInsert.lastInsertRowid);
  res.status(201).json({ item });
}));

router.patch('/checklist/:id', requireAuth, asyncHandler(async (req, res) => {
  const item = await db.get('SELECT * FROM wedding_checklist WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  const nextVal = req.body.completed !== undefined ? (req.body.completed ? 1 : 0) : (item.completed ? 0 : 1);
  await db.run('UPDATE wedding_checklist SET completed = ? WHERE id = ?', nextVal, item.id);
  res.json({ item: { ...item, completed: nextVal } });
}));

router.delete('/checklist/:id', requireAuth, asyncHandler(async (req, res) => {
  await db.run('DELETE FROM wedding_checklist WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  res.json({ ok: true });
}));

export default router;

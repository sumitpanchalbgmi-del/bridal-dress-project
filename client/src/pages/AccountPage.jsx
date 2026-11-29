import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  User, MapPin, Ruler, Calendar, Heart, CreditCard, RotateCcw,
  Gift, CheckSquare, Headphones, LogOut, Trash2, Plus, Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatINR } from '../services/api';
import DressCard from '../components/DressCard';

const TABS = [
  { id: 'profile', label: 'Profile & Loyalty', icon: User },
  { id: 'bookings', label: 'My Bookings', icon: Calendar },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'measurements', label: 'Measurements', icon: Ruler },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'checklist', label: 'Wedding Checklist', icon: CheckSquare },
  { id: 'payments', label: 'Payments & Returns', icon: CreditCard },
  { id: 'support', label: 'Support History', icon: Headphones },
];

export default function AccountPage() {
  const { user, addresses, measurements, checklist, logout, refreshProfile } = useAuth();
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [tab, setTab] = useState(searchParams.get('tab') || 'profile');
  const [bookings, setBookings] = useState([]);
  const [returns, setReturns] = useState([]);
  const [wishlistDresses, setWishlistDresses] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [coupons, setCoupons] = useState([]);

  const [profileForm, setProfileForm] = useState({ name: '', phone: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [addrForm, setAddrForm] = useState({ label: 'Home', full_name: '', phone: '', line1: '', city: '', state: '', pincode: '' });
  const [measForm, setMeasForm] = useState({ bust: 34, waist: 28, hip: 38, shoulder: 14.5, height_cm: 164, dress_length: 'Standard Floor Length (57–58 in)', fit_notes: '' });
  const [taskInput, setTaskInput] = useState({ title: '', occasion: 'Wedding Ceremony', due_date: '' });

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t) setTab(t);
  }, [searchParams]);

  useEffect(() => {
    if (!user) return;
    setProfileForm({ name: user.name, phone: user.phone || '' });
    if (measurements) {
      setMeasForm({
        bust: measurements.bust || 34,
        waist: measurements.waist || 28,
        hip: measurements.hip || 38,
        shoulder: measurements.shoulder || 14.5,
        height_cm: measurements.height_cm || 164,
        dress_length: measurements.dress_length || 'Standard Floor Length (57–58 in)',
        fit_notes: measurements.fit_notes || '',
      });
    }
    Promise.all([
      apiRequest('/bookings/my'),
      apiRequest('/returns/my'),
      apiRequest('/wishlist'),
      apiRequest('/support/my-tickets'),
      apiRequest('/coupons'),
    ])
      .then(([b, r, w, s, c]) => {
        setBookings(b.bookings || []);
        setReturns(r.returns || []);
        setWishlistDresses(w.wishlist || []);
        setTickets(s.tickets || []);
        setCoupons(c.coupons || []);
      })
      .catch(() => {});
  }, [user, measurements]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-4xl font-semibold">My Bridal Account</h1>
        <p className="text-sm text-[#6C5D60]">Sign in to access your bookings, measurement profile, wishlist, and loyalty rewards.</p>
        <Link to="/auth" className="btn-burgundy px-7 py-3 rounded-full text-xs font-semibold inline-block">
          Sign In / Register
        </Link>
      </div>
    );
  }

  const switchTab = (id) => {
    setTab(id);
    setSearchParams({ tab: id });
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    await apiRequest('/auth/me', { method: 'PUT', body: JSON.stringify(profileForm) });
    await refreshProfile();
    addToast('Profile updated!', 'success');
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/auth/password', { method: 'PUT', body: JSON.stringify(pwForm) });
      setPwForm({ currentPassword: '', newPassword: '' });
      addToast(res.message || 'Password updated!', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const addAddress = async (e) => {
    e.preventDefault();
    await apiRequest('/auth/addresses', { method: 'POST', body: JSON.stringify({ ...addrForm, is_default: addresses.length === 0 }) });
    setAddrForm({ label: 'Home', full_name: '', phone: '', line1: '', city: '', state: '', pincode: '' });
    await refreshProfile();
    addToast('Address saved!', 'success');
  };

  const saveMeasurements = async (e) => {
    e.preventDefault();
    const res = await apiRequest('/auth/measurements', { method: 'PUT', body: JSON.stringify(measForm) });
    await refreshProfile();
    addToast(`Measurement profile updated (Recommended Size: ${res.recommended_size})`, 'success');
  };

  const addChecklistTask = async (e) => {
    e.preventDefault();
    if (!taskInput.title.trim()) return;
    await apiRequest('/auth/checklist', { method: 'POST', body: JSON.stringify(taskInput) });
    setTaskInput({ title: '', occasion: 'Wedding Ceremony', due_date: '' });
    await refreshProfile();
  };

  const toggleTask = async (id) => {
    await apiRequest(`/auth/checklist/${id}`, { method: 'PATCH', body: JSON.stringify({}) });
    await refreshProfile();
  };

  const upcoming = bookings.filter((b) => !['RETURNED', 'COMPLETED', 'CANCELLED'].includes(b.status));
  const previous = bookings.filter((b) => ['RETURNED', 'COMPLETED', 'CANCELLED'].includes(b.status));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DBD0] pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">
            {user.membership_tier} Member • {user.loyalty_points} Noor Reward Points
          </p>
          <h1 className="font-display text-4xl font-semibold mt-1">Welcome, {user.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <Link to="/admin" className="btn-champagne px-5 py-2 rounded-full text-xs font-semibold">
              Open Admin Dashboard
            </Link>
          )}
          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="px-4 py-2 rounded-full border border-[#E5DBD0] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#F2ECE4]"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3 space-y-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => switchTab(t.id)}
              className={`w-full flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-semibold text-left transition-colors ${
                tab === t.id ? 'bg-[#6B1D2F] text-white' : 'bg-[#FFFDF9] border border-[#E5DBD0] hover:bg-[#F2ECE4]'
              }`}
            >
              <t.icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          ))}
        </aside>

        <div className="lg:col-span-9">
          {tab === 'profile' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[#6B1D2F] text-white p-5">
                  <p className="text-xs text-[#E9C6CA] uppercase tracking-wider">Loyalty Balance</p>
                  <p className="font-display text-3xl font-semibold mt-1">{user.loyalty_points} pts</p>
                  <p className="text-[11px] text-[#E5DBD0]/80 mt-1">Worth {formatINR(user.loyalty_points)} on styling</p>
                </div>
                <div className="rounded-2xl bg-[#F2ECE4] border border-[#C69C5E] p-5">
                  <p className="text-xs text-[#A57C40] uppercase tracking-wider font-semibold flex items-center gap-1"><Gift className="w-3.5 h-3.5" /> Refer &amp; Earn</p>
                  <p className="font-bold text-lg text-[#6B1D2F] mt-1">{user.referral_code}</p>
                  <p className="text-[11px] text-[#6C5D60] mt-1">Friends get ₹2,500 off; you earn +500 pts</p>
                </div>
                <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5">
                  <p className="text-xs text-[#6C5D60] uppercase tracking-wider font-semibold">Saved Fit Size</p>
                  <p className="font-display text-3xl font-semibold text-[#23191B] mt-1">{measurements?.recommended_size || 'Not Set'}</p>
                  <p className="text-[11px] text-[#6C5D60] mt-1">Update anytime in Measurements</p>
                </div>
              </div>

              <form onSubmit={saveProfile} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold">Personal Details</h2>
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <label className="text-xs font-semibold text-[#6C5D60]">
                    Full Name
                    <input value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#23191B]" />
                  </label>
                  <label className="text-xs font-semibold text-[#6C5D60]">
                    Phone Number
                    <input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#23191B]" />
                  </label>
                </div>
                <button type="submit" className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold">Save Profile</button>
              </form>

              <form onSubmit={changePassword} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold">Security &amp; Password</h2>
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <label className="text-xs font-semibold text-[#6C5D60]">
                    Current Password
                    <input type="password" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#23191B]" />
                  </label>
                  <label className="text-xs font-semibold text-[#6C5D60]">
                    New Password (min 6 chars)
                    <input type="password" required minLength={6} value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#23191B]" />
                  </label>
                </div>
                <button type="submit" className="btn-champagne px-6 py-2.5 rounded-full text-xs font-semibold">Update Password</button>
              </form>

              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3">
                <h3 className="font-display text-xl font-semibold flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#C69C5E]" /> Available Coupons</h3>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  {coupons.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0] flex items-center justify-between">
                      <div>
                        <p className="font-bold text-[#6B1D2F]">{c.code}</p>
                        <p className="text-[#6C5D60]">{c.title}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'bookings' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-semibold">Upcoming Rentals ({upcoming.length})</h2>
              {upcoming.map((b) => (
                <div key={b.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-bold text-sm">{b.booking_code}</span>
                    <span className="px-3 py-1 rounded-full bg-[#6B1D2F] text-white font-semibold">{b.status}</span>
                  </div>
                  {b.items?.map((it) => (
                    <div key={it.id} className="flex items-center gap-3">
                      <img src={it.dress_image} alt={it.dress_name} className="w-14 h-20 object-cover rounded-lg" />
                      <div>
                        <p className="font-semibold text-sm">{it.dress_name}</p>
                        <p className="text-[#6C5D60]">Size {it.size} • {it.start_date} to {it.end_date}</p>
                      </div>
                    </div>
                  ))}
                  <div className="flex gap-3 pt-2">
                    <Link to={`/track-delivery?code=${b.booking_code}`} className="text-[#6B1D2F] font-semibold underline">Track Delivery</Link>
                    <Link to="/return-pickup" className="text-[#A57C40] font-semibold underline">Schedule Return</Link>
                  </div>
                </div>
              ))}

              <h2 className="font-display text-2xl font-semibold pt-4">Previous Rentals ({previous.length})</h2>
              {previous.map((b) => (
                <div key={b.id} className="rounded-2xl bg-[#FAF8F4] border border-[#E5DBD0] p-5 text-xs flex justify-between items-center">
                  <div>
                    <p className="font-bold">{b.booking_code} — {b.items?.[0]?.dress_name}</p>
                    <p className="text-[#6C5D60]">{b.status} • Paid {formatINR(b.total_payable)}</p>
                  </div>
                  <Link to={`/dress/${b.items?.[0]?.dress_id}`} className="text-[#6B1D2F] font-semibold underline">Leave Review</Link>
                </div>
              ))}
            </div>
          )}

          {tab === 'wishlist' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-semibold">Saved Wishlist ({wishlistDresses.length})</h2>
              {wishlistDresses.length === 0 ? (
                <p className="text-sm text-[#6C5D60]">No saved outfits yet. Tap the heart icon on any dress to save it here.</p>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {wishlistDresses.map((d) => <DressCard key={d.id} dress={d} />)}
                </div>
              )}
            </div>
          )}

          {tab === 'measurements' && (
            <form onSubmit={saveMeasurements} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold">Saved Bridal Measurement Profile</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                {[
                  { key: 'bust', label: 'Bust (in)' },
                  { key: 'waist', label: 'Waist (in)' },
                  { key: 'hip', label: 'Hip (in)' },
                  { key: 'shoulder', label: 'Shoulder (in)' },
                  { key: 'height_cm', label: 'Height (cm)' },
                ].map((f) => (
                  <label key={f.key} className="font-semibold text-[#6C5D60]">
                    {f.label}
                    <input type="number" step="0.5" value={measForm[f.key]} onChange={(e) => setMeasForm({ ...measForm, [f.key]: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
                  </label>
                ))}
                <label className="font-semibold text-[#6C5D60]">
                  Dress Length
                  <input value={measForm.dress_length} onChange={(e) => setMeasForm({ ...measForm, dress_length: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
                </label>
              </div>
              <textarea rows={2} value={measForm.fit_notes} onChange={(e) => setMeasForm({ ...measForm, fit_notes: e.target.value })} placeholder="Tailoring notes..." className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] p-3 text-sm" />
              <button type="submit" className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold">Save Measurements</button>
            </form>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-4">
                {addresses.map((a) => (
                  <div key={a.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-4 text-xs space-y-1">
                    <div className="flex justify-between font-bold text-sm">
                      <span>{a.label}</span>
                      <button
                        onClick={async () => {
                          await apiRequest(`/auth/addresses/${a.id}`, { method: 'DELETE' });
                          await refreshProfile();
                        }}
                        className="text-[#6C5D60] hover:text-[#6B1D2F]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p>{a.full_name} • {a.phone}</p>
                    <p className="text-[#6C5D60]">{a.line1}, {a.city}, {a.state} — {a.pincode}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={addAddress} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3 text-xs">
                <h3 className="font-display text-xl font-semibold">Add New Delivery Address</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input required placeholder="Label (Home / Venue)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
                  <input required placeholder="Full Name" value={addrForm.full_name} onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
                  <input required placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
                  <input required placeholder="PIN Code" value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
                  <input required placeholder="Street / House" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} className="sm:col-span-2 rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
                  <input required placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
                  <input required placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
                </div>
                <button type="submit" className="btn-burgundy px-6 py-2.5 rounded-full font-semibold">Save Address</button>
              </form>
            </div>
          )}

          {tab === 'checklist' && (
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold">Wedding Trousseau Planner Checklist</h2>
              <form onSubmit={addChecklistTask} className="flex flex-wrap gap-2">
                <input
                  required
                  placeholder="Add task (e.g. Book Sangeet Lehenga & Jewellery)"
                  value={taskInput.title}
                  onChange={(e) => setTaskInput({ ...taskInput, title: e.target.value })}
                  className="flex-1 rounded-full border border-[#E5DBD0] bg-[#FAF8F4] px-4 py-2 text-xs"
                />
                <button type="submit" className="btn-burgundy px-5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </form>
              <div className="space-y-2">
                {checklist.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0] text-xs">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input type="checkbox" checked={item.completed === 1} onChange={() => toggleTask(item.id)} className="accent-[#6B1D2F]" />
                      <span className={item.completed ? 'line-through text-[#6C5D60]' : 'font-medium'}>{item.title}</span>
                    </label>
                    <button
                      onClick={async () => {
                        await apiRequest(`/auth/checklist/${item.id}`, { method: 'DELETE' });
                        await refreshProfile();
                      }}
                      className="text-[#6C5D60] hover:text-[#6B1D2F]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'payments' && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3">
                <h2 className="font-display text-2xl font-semibold">Payment History</h2>
                {bookings.map((b) => (
                  <div key={b.id} className="flex justify-between text-xs p-3 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0]">
                    <div>
                      <p className="font-bold">{b.booking_code} • {b.payment_method} ({b.payment_mode})</p>
                      <p className="text-[#6C5D60]">{b.created_at}</p>
                    </div>
                    <span className="font-bold text-[#6B1D2F]">{formatINR(b.total_payable)}</span>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3">
                <h2 className="font-display text-2xl font-semibold flex items-center gap-2"><RotateCcw className="w-5 h-5 text-[#6B1D2F]" /> Return &amp; Deposit Refunds</h2>
                {returns.map((r) => (
                  <div key={r.id} className="flex justify-between text-xs p-3 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0]">
                    <div>
                      <p className="font-bold">{r.booking_code} • {r.status}</p>
                      <p className="text-[#6C5D60]">{r.condition_notes}</p>
                    </div>
                    <span className="font-bold text-emerald-800">{formatINR(r.refund_amount)} ({r.refund_status})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'support' && (
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold">Customer Support Tickets</h2>
                <Link to="/contact" className="btn-burgundy px-4 py-2 rounded-full text-xs font-semibold">New Ticket</Link>
              </div>
              {tickets.length === 0 ? (
                <p className="text-sm text-[#6C5D60]">No support tickets raised yet.</p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0] text-xs space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{t.ticket_code} — {t.subject}</span>
                      <span className="text-[#6B1D2F]">{t.status}</span>
                    </div>
                    <p className="text-[#6C5D60]">{t.message}</p>
                    {t.admin_reply && <p className="text-emerald-900 bg-emerald-50 p-2 rounded-lg mt-2"><strong>Atelier Reply:</strong> {t.admin_reply}</p>}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

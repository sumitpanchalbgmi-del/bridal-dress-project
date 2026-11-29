import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, CalendarCheck, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatINR } from '../services/api';

export default function ReturnPickupPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [bookings, setBookings] = useState([]);
  const [returns, setReturns] = useState([]);
  const [centres, setCentres] = useState([]);
  const [form, setForm] = useState({
    booking_id: '',
    return_mode: 'HOME_PICKUP',
    pickup_date: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    pickup_slot: '10:00 AM – 1:00 PM',
    collection_centre: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    apiRequest('/delivery/centres').then((r) => {
      setCentres(r.centres || []);
      if (r.centres?.[0]) setForm((prev) => ({ ...prev, collection_centre: r.centres[0].name }));
    });
    if (!user) return;
    const [bRes, rRes] = await Promise.all([apiRequest('/bookings/my'), apiRequest('/returns/my')]);
    setBookings(bRes.bookings || []);
    setReturns(rRes.returns || []);
    const active = (bRes.bookings || []).find((b) => b.status !== 'COMPLETED' && b.status !== 'CANCELLED');
    if (active) setForm((prev) => ({ ...prev, booking_id: String(active.id) }));
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const scheduleReturn = async (e) => {
    e.preventDefault();
    if (!form.booking_id) {
      addToast('Select a booking to schedule return.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/returns/schedule', {
        method: 'POST',
        body: JSON.stringify({ ...form, booking_id: Number(form.booking_id) }),
      });
      addToast('Return pickup scheduled successfully!', 'success');
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="border-b border-[#E5DBD0] pb-6">
        <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Effortless Post-Wedding Care</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold mt-1">Return Pickup &amp; Deposit Refund</h1>
      </div>

      {!user ? (
        <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-10 text-center space-y-4">
          <h2 className="font-display text-2xl font-semibold">Sign in to manage your rental returns</h2>
          <Link to="/auth?redirect=/return-pickup" className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold inline-block">
            Sign In
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8">
          <form onSubmit={scheduleReturn} className="lg:col-span-5 rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4 h-fit">
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-[#6B1D2F]" /> Schedule Return Pickup
            </h2>

            <label className="block text-xs font-semibold text-[#6C5D60]">
              Select Booking
              <select
                value={form.booking_id}
                onChange={(e) => setForm({ ...form, booking_id: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2.5 text-sm text-[#23191B]"
              >
                <option value="">Choose a booking...</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.booking_code} — {b.items?.[0]?.dress_name} (Return by {b.items?.[0]?.end_date})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setForm({ ...form, return_mode: 'HOME_PICKUP' })}
                className={`p-3 rounded-xl border font-semibold ${form.return_mode === 'HOME_PICKUP' ? 'border-[#6B1D2F] bg-[#6B1D2F] text-white' : 'border-[#E5DBD0]'}`}
              >
                Doorstep Pickup (Free)
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, return_mode: 'COLLECTION_CENTRE' })}
                className={`p-3 rounded-xl border font-semibold ${form.return_mode === 'COLLECTION_CENTRE' ? 'border-[#6B1D2F] bg-[#6B1D2F] text-white' : 'border-[#E5DBD0]'}`}
              >
                Centre Drop-Off
              </button>
            </div>

            {form.return_mode === 'COLLECTION_CENTRE' && (
              <select
                value={form.collection_centre}
                onChange={(e) => setForm({ ...form, collection_centre: e.target.value })}
                className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2.5 text-sm"
              >
                {centres.map((c) => (
                  <option key={c.id} value={c.name}>{c.name} ({c.city})</option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="font-semibold text-[#6C5D60]">
                Pickup Date
                <input
                  type="date"
                  required
                  value={form.pickup_date}
                  onChange={(e) => setForm({ ...form, pickup_date: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
                />
              </label>
              <label className="font-semibold text-[#6C5D60]">
                Time Slot
                <select
                  value={form.pickup_slot}
                  onChange={(e) => setForm({ ...form, pickup_slot: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
                >
                  <option>10:00 AM – 1:00 PM</option>
                  <option>2:00 PM – 5:00 PM</option>
                  <option>5:00 PM – 8:00 PM</option>
                </select>
              </label>
            </div>

            <div className="p-3 rounded-xl bg-[#F2ECE4] text-[11px] text-[#6C5D60] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#6B1D2F] shrink-0 mt-0.5" />
              <span>Late returns incur ₹1,500/day after your scheduled end date. Dry-cleaning is included at no cost.</span>
            </div>

            <button type="submit" disabled={submitting} className="btn-burgundy w-full py-3 rounded-full text-xs font-semibold">
              {submitting ? 'Scheduling...' : 'Confirm Return Schedule'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-[#6B1D2F]" /> Active Return &amp; Deposit Inspection Status
            </h2>

            {returns.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-8 text-sm text-[#6C5D60]">
                No return pickups scheduled yet.
              </div>
            ) : (
              returns.map((r) => (
                <div key={r.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#23191B]">Booking {r.booking_code}</span>
                    <span className="px-3 py-1 rounded-full bg-[#E9C6CA]/50 text-[#6B1D2F] font-semibold">
                      {r.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-[#6C5D60]">
                    Mode: <strong>{r.return_mode.replace('_', ' ')}</strong> • Scheduled: <strong>{r.pickup_date} ({r.pickup_slot})</strong>
                  </p>
                  <p className="text-[#23191B]">Inspection Notes: {r.condition_notes}</p>
                  <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#EFE7DC]">
                    <div><span className="text-[#6C5D60]">Deposit Held</span><p className="font-bold">{formatINR(r.security_deposit)}</p></div>
                    <div><span className="text-[#6C5D60]">Late / Damage Fee</span><p className="font-bold">{formatINR((r.late_fee || 0) + (r.damage_fee || 0))}</p></div>
                    <div>
                      <span className="text-[#6C5D60]">Refund Status</span>
                      <p className="font-bold text-emerald-800 inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" /> {formatINR(r.refund_amount)} ({r.refund_status})
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

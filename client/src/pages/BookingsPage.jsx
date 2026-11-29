import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Truck, RotateCcw, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatINR } from '../services/api';

export default function BookingsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadBookings = () => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiRequest('/bookings/my')
      .then((res) => setBookings(res.bookings || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBookings();
  }, [user]);

  const cancelBooking = async (id, code) => {
    if (!window.confirm(`Cancel booking ${code}? Your dates will be released immediately.`)) return;
    try {
      await apiRequest(`/bookings/${id}/cancel`, { method: 'PATCH', body: JSON.stringify({}) });
      addToast(`Booking ${code} cancelled.`, 'info');
      loadBookings();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <Calendar className="w-10 h-10 text-[#C69C5E] mx-auto" />
        <h1 className="font-display text-4xl font-semibold">My Bridal Bookings</h1>
        <p className="text-sm text-[#6C5D60]">Sign in to view your upcoming wedding reservations and return schedules.</p>
        <Link to="/auth?redirect=/bookings" className="btn-burgundy px-7 py-3 rounded-full text-xs font-semibold inline-block">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DBD0] pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Reservation Ledger</p>
          <h1 className="font-display text-4xl font-semibold mt-1">My Bookings ({bookings.length})</h1>
        </div>
        <Link to="/explore" className="btn-burgundy px-5 py-2.5 rounded-full text-xs font-semibold">
          Book Another Outfit
        </Link>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-[#F2ECE4] animate-pulse" />
      ) : bookings.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-12 text-center space-y-3">
          <h2 className="font-display text-2xl font-semibold">No bookings yet</h2>
          <Link to="/explore" className="btn-champagne px-6 py-2.5 rounded-full text-xs font-semibold inline-block">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((b) => (
            <div key={b.id} className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE7DC]">
                <div>
                  <span className="font-bold text-base text-[#23191B]">{b.booking_code}</span>
                  <span className="text-xs text-[#6C5D60] ml-3">{b.delivery_type} • {b.payment_method} ({b.payment_mode})</span>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#6B1D2F] text-white text-xs font-semibold">
                  {b.status.replace(/_/g, ' ')}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {b.items?.map((it) => (
                  <div key={it.id} className="flex gap-3 text-xs">
                    <img src={it.dress_image} alt={it.dress_name} className="w-20 h-28 object-cover object-top rounded-xl" />
                    <div className="space-y-1">
                      <p className="font-display text-lg font-semibold">{it.dress_name}</p>
                      <p className="text-[#6C5D60]">Size {it.size} • {it.color}</p>
                      <p className="text-[#6C5D60]">Dates: {it.start_date} → {it.end_date}</p>
                      <p className="font-semibold text-[#6B1D2F]">Rent {formatINR(it.rental_price)} + Deposit {formatINR(it.security_deposit)}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFE7DC] text-xs">
                <span className="font-bold text-sm">Total Paid: {formatINR(b.total_payable)}</span>
                <div className="flex flex-wrap gap-3">
                  <Link to={`/track-delivery?code=${b.booking_code}`} className="inline-flex items-center gap-1 font-semibold text-[#6B1D2F] hover:underline">
                    <Truck className="w-4 h-4" /> Track Delivery
                  </Link>
                  <Link to="/return-pickup" className="inline-flex items-center gap-1 font-semibold text-[#A57C40] hover:underline">
                    <RotateCcw className="w-4 h-4" /> Schedule / View Return
                  </Link>
                  {['CONFIRMED_SANDBOX', 'CONFIRMED', 'PENDING_PAYMENT', 'PREPARING'].includes(b.status) && (
                    <button
                      type="button"
                      onClick={() => cancelBooking(b.id, b.booking_code)}
                      className="inline-flex items-center gap-1 font-semibold text-rose-700 hover:underline"
                    >
                      <XCircle className="w-4 h-4" /> Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

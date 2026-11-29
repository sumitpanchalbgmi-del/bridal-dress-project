import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, MapPin, Truck, Store, Info, CheckCircle2, Zap } from 'lucide-react';
import { apiRequest, formatINR } from '../services/api';
import { useToast } from '../context/ToastContext';

const ORDER_STEPS = [
  'CONFIRMED_SANDBOX',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'RETURN_SCHEDULED',
  'RETURNED',
  'COMPLETED',
];

export default function TrackDeliveryPage() {
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const [bookingCode, setBookingCode] = useState(searchParams.get('code') || 'NZ-2026-1001');
  const [tracking, setTracking] = useState(null);
  const [pin, setPin] = useState('110024');
  const [pinResult, setPinResult] = useState(null);
  const [centres, setCentres] = useState([]);
  const [mapsConfigured, setMapsConfigured] = useState(false);
  const [mapsKey, setMapsKey] = useState(null);
  const [selectedCentre, setSelectedCentre] = useState(null);

  useEffect(() => {
    apiRequest('/delivery/centres')
      .then((res) => {
        setCentres(res.centres || []);
        setMapsConfigured(Boolean(res.googleMapsConfigured));
        setMapsKey(res.googleMapsApiKey || null);
        if (res.centres?.[0]) setSelectedCentre(res.centres[0]);
      })
      .catch(() => {});
    const initialCode = searchParams.get('code') || 'NZ-2026-1001';
    setBookingCode(initialCode);
    lookupOrder(initialCode);
    checkPin('110024');
  }, []);

  const lookupOrder = async (codeToFetch = bookingCode) => {
    if (!codeToFetch.trim()) return;
    try {
      const res = await apiRequest(`/bookings/track/${encodeURIComponent(codeToFetch.trim())}`);
      setTracking(res.booking);
    } catch (err) {
      setTracking(null);
      addToast(err.message, 'error');
    }
  };

  const checkPin = async (pinToFetch = pin) => {
    try {
      const res = await apiRequest(`/delivery/check-pincode?pincode=${encodeURIComponent(pinToFetch)}`);
      setPinResult(res);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const currentIdx = tracking ? ORDER_STEPS.indexOf(tracking.status) : -1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="border-b border-[#E5DBD0] pb-6">
        <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Real Database Order Milestones</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold mt-1">Track Delivery &amp; PIN Availability</h1>
      </div>

      {/* Track by Booking ID */}
      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-5">
          <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
            <Truck className="w-5 h-5 text-[#6B1D2F]" /> Order Status Lookup
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookupOrder();
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6C5D60] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bookingCode}
                onChange={(e) => setBookingCode(e.target.value)}
                placeholder="Enter Booking ID (e.g. NZ-2026-1001)"
                className="w-full rounded-full border border-[#E5DBD0] bg-[#FAF8F4] pl-10 pr-4 py-2.5 text-sm outline-none"
              />
            </div>
            <button type="submit" className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold">
              Track Order
            </button>
          </form>

          {tracking && (
            <div className="space-y-5 pt-2">
              <div className="p-4 rounded-2xl bg-[#F2ECE4] border border-[#C69C5E]/50 text-xs space-y-1">
                <div className="flex flex-wrap justify-between gap-2 font-semibold text-sm">
                  <span>Booking {tracking.booking_code}</span>
                  <span className="text-[#6B1D2F]">{tracking.status.replace(/_/g, ' ')}</span>
                </div>
                <p className="text-[#6C5D60]">
                  Delivery Mode: <strong>{tracking.delivery_type}</strong> • ETA: <strong>{tracking.delivery_eta}</strong>
                </p>
                {tracking.delivery_partner_note && <p className="text-[#23191B]">Update: {tracking.delivery_partner_note}</p>}
              </div>

              <div className="space-y-2.5">
                {ORDER_STEPS.map((step, i) => {
                  const done = currentIdx >= i;
                  return (
                    <div key={step} className="flex items-center gap-3 text-xs">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${done ? 'bg-[#6B1D2F] text-white' : 'bg-[#F2ECE4] text-[#6C5D60]'}`}>
                        {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : i + 1}
                      </span>
                      <span className={done ? 'font-semibold text-[#23191B]' : 'text-[#6C5D60]'}>{step.replace(/_/g, ' ')}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* PIN Code Checker + Google Maps Integration notice */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#6B1D2F]" /> PIN Code Serviceability Checker
            </h2>
            <p className="text-xs text-[#6C5D60]">
              Try <strong>110024</strong> (Delhi Express), <strong>400050</strong> (Mumbai Express), <strong>400001</strong> (Partner Busy), or <strong>302001</strong> (Jaipur Standard).
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="flex-1 rounded-full border border-[#E5DBD0] bg-[#FAF8F4] px-4 py-2 text-sm"
              />
              <button onClick={() => checkPin()} className="btn-champagne px-5 py-2 rounded-full text-xs font-semibold">
                Check
              </button>
            </div>

            {pinResult && (
              <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-[#E5DBD0] text-xs space-y-2">
                <p className="font-semibold text-sm">{pinResult.city} — {pinResult.area}</p>
                {pinResult.express_30min_available ? (
                  <p className="text-emerald-800 font-semibold flex items-center gap-1.5">
                    <Zap className="w-4 h-4" /> 30-Minute Express Delivery Active ({formatINR(pinResult.fees?.express)})
                  </p>
                ) : (
                  <p className="text-[#6C5D60]">{pinResult.express_reason}</p>
                )}
                <p>Same-Day Courier: {pinResult.same_day_available ? `Available (${formatINR(pinResult.fees?.same_day)})` : 'Not available'}</p>
                <p>Scheduled Delivery: FREE ({pinResult.scheduled_eta})</p>
              </div>
            )}
          </div>

          <div className="rounded-3xl bg-[#F2ECE4] border border-[#C69C5E]/50 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold flex items-center gap-2">
                <Store className="w-5 h-5 text-[#6B1D2F]" /> Collection Centres &amp; Map
              </h3>
              <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#FFFDF9] border border-[#C69C5E] font-semibold">
                {mapsConfigured ? 'Google Maps Live' : 'Google Maps API Key Required for Live Map'}
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              {centres.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedCentre(c)}
                  className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                    selectedCentre?.id === c.id ? 'bg-[#FFFDF9] border-[#6B1D2F]' : 'bg-[#FFFDF9] border-[#E5DBD0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#23191B]">{c.name} ({c.city})</p>
                      <p className="text-[#6C5D60]">{c.address} • {c.pincode}</p>
                      <p className="text-[#A57C40] mt-0.5">{c.hours} • {c.trial_rooms_available} Private Trial Suites</p>
                    </div>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-[11px] font-semibold text-[#6B1D2F] hover:underline shrink-0"
                    >
                      Directions ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
            {mapsConfigured && mapsKey && selectedCentre ? (
              <iframe
                title={selectedCentre.name}
                className="w-full h-52 rounded-2xl border border-[#C69C5E]/50"
                loading="lazy"
                src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapsKey)}&q=${encodeURIComponent(`${selectedCentre.name}, ${selectedCentre.address}`)}`}
              />
            ) : (
              <p className="text-[11px] text-[#6C5D60] flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>Embedded interactive Google Maps activates when <code>GOOGLE_MAPS_API_KEY</code> is configured. Use “Directions ↗” above to open any boutique in Google Maps.</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

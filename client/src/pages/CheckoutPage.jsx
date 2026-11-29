import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin, Zap, Truck, Store, CreditCard, ShieldAlert, CheckCircle2, Tag, Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatINR } from '../services/api';

export default function CheckoutPage() {
  const { user, addresses } = useAuth();
  const { items, clearCart } = useCart();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [paymentConfig, setPaymentConfig] = useState(null);
  const [centres, setCentres] = useState([]);
  const [deliveryType, setDeliveryType] = useState('SCHEDULED');
  const [pickupCentre, setPickupCentre] = useState('');
  const [address, setAddress] = useState({
    full_name: '',
    phone: '',
    line1: '',
    city: 'New Delhi',
    state: 'Delhi',
    pincode: '110024',
  });
  const [pinInfo, setPinInfo] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [quote, setQuote] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    apiRequest('/bookings/payment-config').then(setPaymentConfig).catch(() => {});
    apiRequest('/delivery/centres')
      .then((res) => {
        setCentres(res.centres || []);
        if (res.centres?.[0]) setPickupCentre(res.centres[0].name);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (addresses.length > 0) {
      const def = addresses.find((a) => a.is_default) || addresses[0];
      setAddress({
        full_name: def.full_name,
        phone: def.phone,
        line1: def.line1,
        city: def.city,
        state: def.state,
        pincode: def.pincode,
      });
    } else if (user) {
      setAddress((prev) => ({ ...prev, full_name: user.name, phone: user.phone || '' }));
    }
  }, [addresses, user]);

  useEffect(() => {
    if (!address.pincode || address.pincode.length !== 6) return;
    const firstDressId = items[0]?.dress_id || '';
    apiRequest(`/delivery/check-pincode?pincode=${address.pincode}&dressId=${firstDressId}`)
      .then((res) => {
        setPinInfo(res);
        if (!res.express_30min_available && deliveryType === 'EXPRESS_30MIN') {
          setDeliveryType('SCHEDULED');
        }
      })
      .catch(() => setPinInfo(null));
  }, [address.pincode, items]);

  useEffect(() => {
    if (items.length === 0) return;
    apiRequest('/bookings/quote', {
      method: 'POST',
      body: JSON.stringify({
        items,
        coupon_code: appliedCoupon,
        delivery_type: deliveryType,
        pincode: address.pincode,
      }),
    })
      .then(setQuote)
      .catch(() => {});
  }, [items, appliedCoupon, deliveryType, address.pincode]);

  const applyCoupon = async () => {
    if (!couponInput.trim()) return;
    try {
      const rentalSum = items.reduce((s, i) => s + Number(i.rental_price || 0), 0);
      const res = await apiRequest('/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput.trim(), order_amount: rentalSum }),
      });
      setAppliedCoupon(res.coupon.code);
      addToast(`Promo ${res.coupon.code} applied (-${formatINR(res.discount)})`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const loadRazorpayScript = () => new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!user) {
      addToast('Please sign in first to complete your booking.', 'error');
      navigate('/auth?redirect=/checkout');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          items,
          payment_method: paymentMethod,
          coupon_code: appliedCoupon,
          delivery_type: deliveryType,
          delivery_address: address,
          pickup_centre: deliveryType === 'PICKUP' ? pickupCentre : null,
        }),
      });

      if (!res.isSandbox && paymentConfig?.razorpayConfigured) {
        const sdkOk = await loadRazorpayScript();
        if (!sdkOk) {
          throw new Error('Could not load Razorpay Checkout SDK.');
        }
        const orderRes = await apiRequest('/bookings/razorpay/create-order', {
          method: 'POST',
          body: JSON.stringify({ booking_id: res.booking.id }),
        });

        await new Promise((resolve, reject) => {
          const rzp = new window.Razorpay({
            key: orderRes.keyId,
            amount: orderRes.order.amount,
            currency: orderRes.order.currency,
            name: 'Noor & Zari Couture Rentals',
            description: `Rental Booking ${res.booking.booking_code}`,
            order_id: orderRes.order.id,
            prefill: {
              name: address.full_name || user.name,
              email: user.email,
              contact: address.phone || user.phone || '',
            },
            theme: { color: '#6B1D2F' },
            handler: async (response) => {
              try {
                const verifyRes = await apiRequest('/bookings/razorpay/verify', {
                  method: 'POST',
                  body: JSON.stringify({
                    booking_id: res.booking.id,
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_signature: response.razorpay_signature,
                  }),
                });
                res.booking = { ...res.booking, ...verifyRes.booking };
                resolve();
              } catch (vErr) {
                reject(vErr);
              }
            },
            modal: {
              ondismiss: () => reject(new Error('Payment cancelled. Your booking was saved as pending.')),
            },
          });
          rzp.open();
        });
      }

      setConfirmedBooking(res);
      clearCart();
      addToast(`Booking ${res.booking.booking_code} confirmed!`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedBooking) {
    const b = confirmedBooking.booking;
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <div className="rounded-3xl bg-[#FFFDF9] border-2 border-[#C69C5E] p-8 sm:p-10 space-y-6 shadow-xl">
          <div className="flex items-center gap-3 text-emerald-800">
            <CheckCircle2 className="w-8 h-8" />
            <div>
              <p className="text-xs uppercase tracking-widest font-semibold">
                {confirmedBooking.isSandbox ? 'Sandbox Reservation Recorded' : 'Booking Confirmed'}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#23191B]">
                Booking ID: {b.booking_code}
              </h1>
            </div>
          </div>

          {confirmedBooking.isSandbox && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
              <strong>Demo / Sandbox Notice:</strong> Live Razorpay keys are not configured in this environment, so this reservation is persisted in Sandbox Demo Mode (no real money was charged).
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4 text-xs bg-[#FAF8F4] p-4 rounded-2xl border border-[#E5DBD0]">
            <div><strong>Status:</strong> {b.status}</div>
            <div><strong>Payment Mode:</strong> {b.payment_method} ({b.payment_mode})</div>
            <div><strong>Delivery Option:</strong> {b.delivery_type}</div>
            <div><strong>Estimated Dispatch:</strong> {b.delivery_eta}</div>
            <div><strong>Total Payable:</strong> {formatINR(b.total_payable)}</div>
            <div><strong>Loyalty Earned:</strong> +{confirmedBooking.earnedPoints} Noor Points</div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/bookings" className="btn-burgundy px-6 py-3 rounded-full text-xs font-semibold">
              View My Bookings
            </Link>
            <Link to={`/track-delivery?code=${b.booking_code}`} className="btn-champagne px-6 py-3 rounded-full text-xs font-semibold">
              Track Order Status
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">No items in cart to checkout</h1>
        <Link to="/explore" className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold inline-block">
          Browse Outfits
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Secure Couture Checkout</p>
        <h1 className="font-display text-4xl font-semibold mt-1">Delivery, Styling &amp; Payment</h1>
      </div>

      {!user && (
        <div className="p-4 rounded-2xl bg-[#E9C6CA]/40 border border-[#6B1D2F]/30 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>Please sign in or register to lock your dates and earn loyalty points.</span>
          <Link to="/auth?redirect=/checkout" className="btn-burgundy px-5 py-2 rounded-full text-xs font-semibold">
            Sign In / Register
          </Link>
        </div>
      )}

      <form onSubmit={handleConfirmBooking} className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Address & PIN check */}
          <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#6B1D2F]" /> 1. Delivery Location &amp; PIN Check
            </h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <input required placeholder="Full Name" value={address.full_name} onChange={(e) => setAddress({ ...address, full_name: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm" />
              <input required placeholder="Mobile Number" value={address.phone} onChange={(e) => setAddress({ ...address, phone: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm" />
              <input required placeholder="Street / House / Venue" value={address.line1} onChange={(e) => setAddress({ ...address, line1: e.target.value })} className="sm:col-span-2 rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm" />
              <input required placeholder="City" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm" />
              <input required maxLength={6} placeholder="6-digit PIN Code (e.g. 110024)" value={address.pincode} onChange={(e) => setAddress({ ...address, pincode: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-semibold" />
            </div>

            {pinInfo && (
              <div className="p-3.5 rounded-2xl bg-[#F2ECE4] border border-[#C69C5E]/50 text-xs space-y-1">
                <p className="font-semibold text-[#23191B]">{pinInfo.city} • {pinInfo.area} ({pinInfo.hub_name})</p>
                <p className={pinInfo.express_30min_available ? 'text-emerald-800 font-semibold' : 'text-[#6C5D60]'}>
                  {pinInfo.express_reason}
                </p>
              </div>
            )}
          </div>

          {/* 2. Delivery Speed (30-min shown ONLY when eligible!) */}
          <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#6B1D2F]" /> 2. Choose Delivery or Collection Centre Pickup
            </h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {pinInfo?.express_30min_available && (
                <button
                  type="button"
                  onClick={() => setDeliveryType('EXPRESS_30MIN')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    deliveryType === 'EXPRESS_30MIN' ? 'border-[#6B1D2F] bg-[#6B1D2F]/5' : 'border-[#E5DBD0]'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-emerald-800">
                    <span className="inline-flex items-center gap-1"><Zap className="w-4 h-4" /> 30-Min Express</span>
                    <span>{formatINR(pinInfo.fees?.express || 499)}</span>
                  </div>
                  <p className="text-[#6C5D60] mt-1">Active hub stock &amp; express rider verified for PIN {address.pincode}.</p>
                </button>
              )}

              {pinInfo?.same_day_available && (
                <button
                  type="button"
                  onClick={() => setDeliveryType('SAME_DAY')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    deliveryType === 'SAME_DAY' ? 'border-[#6B1D2F] bg-[#6B1D2F]/5' : 'border-[#E5DBD0]'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>Same-Day Courier</span>
                    <span>{formatINR(pinInfo.fees?.same_day || 249)}</span>
                  </div>
                  <p className="text-[#6C5D60] mt-1">4–6 hour insured boutique courier slot.</p>
                </button>
              )}

              <button
                type="button"
                onClick={() => setDeliveryType('SCHEDULED')}
                className={`p-4 rounded-2xl border text-left transition-all ${
                  deliveryType === 'SCHEDULED' ? 'border-[#6B1D2F] bg-[#6B1D2F]/5' : 'border-[#E5DBD0]'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>Scheduled Home Delivery</span>
                  <span className="text-emerald-800">FREE</span>
                </div>
                <p className="text-[#6C5D60] mt-1">Guaranteed delivery 1 day prior to rental start.</p>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryType('PICKUP')}
                className={`p-4 rounded-2xl border text-left transition-all ${
                  deliveryType === 'PICKUP' ? 'border-[#6B1D2F] bg-[#6B1D2F]/5' : 'border-[#E5DBD0]'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1"><Store className="w-4 h-4" /> Atelier Pickup</span>
                  <span className="text-emerald-800">FREE</span>
                </div>
                <p className="text-[#6C5D60] mt-1">Try &amp; collect from our boutique trial lounge.</p>
              </button>
            </div>

            {deliveryType === 'PICKUP' && (
              <select
                value={pickupCentre}
                onChange={(e) => setPickupCentre(e.target.value)}
                className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm"
              >
                {centres.map((c) => (
                  <option key={c.id} value={c.name}>{c.name} — {c.city} ({c.pincode})</option>
                ))}
              </select>
            )}
          </div>

          {/* 3. Payment Method */}
          <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#6B1D2F]" /> 3. Payment Method
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                { id: 'UPI', label: 'UPI (GPay / PhonePe)' },
                { id: 'CARD', label: 'Credit / Debit Card' },
                { id: 'NETBANKING', label: 'Net Banking' },
                { id: 'RAZORPAY', label: 'Razorpay Checkout' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`p-3 rounded-xl border font-semibold ${
                    paymentMethod === m.id ? 'border-[#6B1D2F] bg-[#6B1D2F] text-white' : 'border-[#E5DBD0] bg-[#FAF8F4]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {paymentConfig && !paymentConfig.razorpayConfigured && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{paymentConfig.notice}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Promo & Breakdown */}
        <aside className="lg:col-span-5 rounded-3xl bg-[#FFFDF9] border border-[#C69C5E]/70 p-6 space-y-5 h-fit">
          <h2 className="font-display text-2xl font-semibold">Complete Payment Breakdown</h2>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="w-4 h-4 text-[#A57C40] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Promo code (e.g. FIRSTLUXE20)"
                className="w-full rounded-full border border-[#E5DBD0] bg-[#FAF8F4] pl-10 pr-4 py-2 text-xs outline-none"
              />
            </div>
            <button type="button" onClick={applyCoupon} className="btn-champagne px-4 py-2 rounded-full text-xs font-semibold">
              Apply
            </button>
          </div>

          {quote && (
            <div className="space-y-2.5 text-sm border-y border-[#EFE7DC] py-4">
              <div className="flex justify-between"><span className="text-[#6C5D60]">Rental Amount ({items.length} outfit)</span><span>{formatINR(quote.subtotal_rental)}</span></div>
              <div className="flex justify-between"><span className="text-[#6C5D60]">Makeup &amp; Styling Services</span><span>{formatINR(quote.styling_total)}</span></div>
              <div className="flex justify-between"><span className="text-[#6C5D60]">Refundable Security Deposit</span><span>{formatINR(quote.security_deposit)}</span></div>
              <div className="flex justify-between"><span className="text-[#6C5D60]">Delivery Charges</span><span>{quote.delivery_fee === 0 ? 'FREE' : formatINR(quote.delivery_fee)}</span></div>
              {quote.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-800 font-semibold">
                  <span>Promo Discount ({quote.applied_coupon?.code})</span>
                  <span>-{formatINR(quote.discount_amount)}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-between items-baseline">
            <span className="text-base font-bold">Total Payable</span>
            <span className="text-2xl font-bold text-[#6B1D2F]">{formatINR(quote?.total_payable || 0)}</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-burgundy w-full py-3.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" />
            {submitting ? 'Confirming Reservation...' : paymentConfig?.razorpayConfigured ? 'Pay & Confirm Booking' : 'Confirm Sandbox Demo Booking'}
          </button>
          <p className="text-[11px] text-[#6C5D60] text-center">
            Security deposit is 100% refundable within 24–48 hours of dress return &amp; inspection.
          </p>
        </aside>
      </form>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Heart, Ruler, Sparkles, ShieldCheck, Star, RotateCw,
  ShoppingBag, CheckCircle2, AlertTriangle, MapPin, Upload, Camera
} from 'lucide-react';
import { apiRequest, assetUrl, formatINR } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import AvailabilityCalendar from '../components/AvailabilityCalendar';
import SmartSizeModal from '../components/SmartSizeModal';
import CompleteYourLook from '../components/CompleteYourLook';
import DressCard from '../components/DressCard';

function addDaysIso(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function ProductDetailsPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { addToCart, recordViewed } = useCart();
  const { addToast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [show360, setShow360] = useState(false);
  const [angleIdx, setAngleIdx] = useState(0);

  const [selectedSize, setSelectedSize] = useState('M');
  const [selectedColor, setSelectedColor] = useState('');
  const [durationDays, setDurationDays] = useState(3);
  const [eventDate, setEventDate] = useState(() => addDaysIso(new Date().toISOString().slice(0, 10), 10));
  const [startDate, setStartDate] = useState(() => addDaysIso(new Date().toISOString().slice(0, 10), 9));
  const [endDate, setEndDate] = useState(() => addDaysIso(new Date().toISOString().slice(0, 10), 11));
  const [availability, setAvailability] = useState(null);
  const [customMeasurements, setCustomMeasurements] = useState(null);
  const [stylingAddons, setStylingAddons] = useState([]);
  const [sizeModalOpen, setSizeModalOpen] = useState(false);

  const [pinInput, setPinInput] = useState('110024');
  const [pinStatus, setPinStatus] = useState(null);

  const [reviewForm, setReviewForm] = useState({
    rating_overall: 5,
    rating_quality: 5,
    rating_fit: 5,
    rating_delivery: 5,
    comment: '',
    photo_consent: false,
    photo: null,
  });
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadDress = () => {
    setLoading(true);
    apiRequest(`/dresses/${idOrSlug}`)
      .then((res) => {
        setData(res);
        const availableSize = res.dress.sizes?.find((s) => (res.dress.size_stock?.[s] || 0) > 0);
        setSelectedSize(availableSize || res.dress.sizes?.[0] || 'M');
        setSelectedColor(res.dress.colors?.[0] || '');
        setActiveImageIdx(0);
        setShow360(false);
        recordViewed(res.dress);
      })
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDress();
  }, [idOrSlug]);

  useEffect(() => {
    if (startDate) {
      setEndDate(addDaysIso(startDate, durationDays - 1));
    }
  }, [startDate, durationDays]);

  useEffect(() => {
    if (!data?.dress?.id || !selectedSize || !startDate || !endDate) return;
    apiRequest('/bookings/check-availability', {
      method: 'POST',
      body: JSON.stringify({
        dress_id: data.dress.id,
        size: selectedSize,
        start_date: startDate,
        end_date: endDate,
      }),
    })
      .then(setAvailability)
      .catch(() => setAvailability(null));
  }, [data?.dress?.id, selectedSize, startDate, endDate]);

  const checkPinDelivery = async () => {
    if (!data?.dress) return;
    try {
      const res = await apiRequest(`/delivery/check-pincode?pincode=${encodeURIComponent(pinInput)}&dressId=${data.dress.id}`);
      setPinStatus(res);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-16"><div className="h-[520px] rounded-3xl bg-[#F2ECE4] animate-pulse" /></div>;
  }

  if (!data?.dress) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-display text-3xl font-semibold">Outfit Not Found</h2>
        <Link to="/explore" className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold inline-block">
          Browse All Outfits
        </Link>
      </div>
    );
  }

  const { dress, bookedRanges, reviews, similar, partnerOutfit } = data;
  const isWishlisted = wishlistIds.includes(dress.id);
  const rentalPrice = durationDays === 7 ? dress.rental_price_7day : durationDays === 5 ? dress.rental_price_5day : dress.rental_price_3day;
  const stylingTotal = stylingAddons.reduce((sum, a) => sum + a.price, 0);

  const handleBookOrCart = (goToCheckout = false) => {
    if (!availability?.available) {
      addToast(availability?.reason || 'Selected dates are unavailable for this size.', 'error');
      return;
    }
    addToCart({
      dress_id: dress.id,
      slug: dress.slug,
      dress_name: dress.name,
      designer: dress.designer,
      dress_image: dress.images?.[0],
      size: selectedSize,
      color: selectedColor,
      duration_days: durationDays,
      event_date: eventDate,
      start_date: startDate,
      end_date: endDate,
      rental_price: rentalPrice,
      security_deposit: dress.security_deposit,
      custom_measurements: customMeasurements || {},
      styling_addons: stylingAddons,
    });
    addToast(`Added ${dress.name} (${selectedSize}) to your rental bag`, 'success');
    if (goToCheckout) navigate('/checkout');
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      addToast('Please sign in to submit a verified review.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      const fd = new FormData();
      fd.append('dress_id', dress.id);
      fd.append('rating_overall', reviewForm.rating_overall);
      fd.append('rating_quality', reviewForm.rating_quality);
      fd.append('rating_fit', reviewForm.rating_fit);
      fd.append('rating_delivery', reviewForm.rating_delivery);
      fd.append('comment', reviewForm.comment);
      fd.append('photo_consent', String(reviewForm.photo_consent));
      if (reviewForm.photo && reviewForm.photo_consent) {
        fd.append('photo', reviewForm.photo);
      }
      await apiRequest('/reviews', { method: 'POST', body: fd });
      addToast('Thank you! Your review has been published.', 'success');
      setReviewForm({ rating_overall: 5, rating_quality: 5, rating_fit: 5, rating_delivery: 5, comment: '', photo_consent: false, photo: null });
      loadDress();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
      <div className="grid lg:grid-cols-12 gap-10">
        {/* Left: Images + 360 View + Specs */}
        <div className="lg:col-span-6 space-y-5">
          <div className="relative rounded-3xl overflow-hidden border border-[#E5DBD0] bg-[#F2ECE4] aspect-[3/4]">
            <img
              src={assetUrl(show360 ? (dress.view_360?.[angleIdx]?.image || dress.images?.[0]) : (dress.images?.[activeImageIdx] || dress.images?.[0]))}
              alt={dress.name}
              className="w-full h-full object-cover object-top"
            />
            {show360 && (
              <div className="absolute bottom-4 inset-x-4 bg-[#23191B]/85 backdrop-blur-md text-[#FAF8F4] p-3.5 rounded-2xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#E9C6CA]">{dress.view_360?.[angleIdx]?.angle}</span>
                  <span>{dress.view_360?.[angleIdx]?.note}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, (dress.view_360?.length || 1) - 1)}
                  value={angleIdx}
                  onChange={(e) => setAngleIdx(Number(e.target.value))}
                  className="w-full accent-[#C69C5E]"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setShow360(!show360)}
              className="absolute top-4 right-4 px-3.5 py-2 rounded-full bg-[#FFFDF9]/90 border border-[#C69C5E] text-xs font-semibold inline-flex items-center gap-1.5 shadow-md"
            >
              <RotateCw className="w-3.5 h-3.5 text-[#6B1D2F]" />
              {show360 ? 'Exit 360° View' : '360° Couture View'}
            </button>
          </div>

          <div className="flex gap-3 overflow-x-auto">
            {dress.images?.map((img, i) => (
              <button
                key={i}
                onClick={() => { setShow360(false); setActiveImageIdx(i); }}
                className={`w-20 h-24 rounded-xl overflow-hidden border-2 shrink-0 ${
                  !show360 && activeImageIdx === i ? 'border-[#6B1D2F]' : 'border-[#E5DBD0]'
                }`}
              >
                <img src={assetUrl(img)} alt="Thumbnail" className="w-full h-full object-cover object-top" />
              </button>
            ))}
          </div>

          {/* Fabric & Craft Specifications */}
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-3 text-sm">
            <h3 className="font-display text-2xl font-semibold">Couture Craft &amp; Details</h3>
            <p className="text-[#6C5D60] leading-relaxed">{dress.description}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EFE7DC] text-xs">
              <div><span className="font-semibold text-[#23191B]">Fabric:</span> <span className="text-[#6C5D60]">{dress.fabric}</span></div>
              <div><span className="font-semibold text-[#23191B]">Occasion:</span> <span className="text-[#6C5D60]">{dress.occasion}</span></div>
              <div className="sm:col-span-2"><span className="font-semibold text-[#23191B]">Work &amp; Embroidery:</span> <span className="text-[#6C5D60]">{dress.embroidery}</span></div>
              <div className="sm:col-span-2"><span className="font-semibold text-[#23191B]">Refundable Security Deposit:</span> <span className="text-[#6B1D2F] font-bold">{formatINR(dress.security_deposit)}</span> (100% refundable upon return inspection)</div>
            </div>
          </div>

          {dress.matching_jewellery?.length > 0 && (
            <div className="rounded-2xl bg-[#F2ECE4] border border-[#C69C5E]/50 p-5 space-y-2">
              <p className="text-xs uppercase tracking-widest font-semibold text-[#6B1D2F]">Recommended Jewellery Pairing</p>
              <ul className="text-sm space-y-1 list-disc list-inside text-[#23191B]">
                {dress.matching_jewellery.map((j) => <li key={j}>{j}</li>)}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Booking & Fit Configuration */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-2 border-b border-[#E5DBD0] pb-5">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-[0.22em] text-[#A57C40] font-semibold">{dress.designer}</p>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B1D2F]">
                <Star className="w-4 h-4 fill-[#C69C5E] text-[#C69C5E]" /> {dress.rating_avg} ({dress.review_count} reviews)
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#23191B]">{dress.name}</h1>

            <div className="flex flex-wrap items-baseline gap-4 pt-2">
              <span className="text-3xl font-bold text-[#6B1D2F]">{formatINR(rentalPrice)}</span>
              <span className="text-sm text-[#6C5D60]">for {durationDays} days</span>
              <span className="text-sm text-[#6C5D60] line-through">Retail MRP {formatINR(dress.original_price)}</span>
              <span className="px-2.5 py-1 rounded-full bg-[#E9C6CA]/50 text-[#6B1D2F] text-xs font-semibold">
                + {formatINR(dress.security_deposit)} refundable deposit
              </span>
            </div>
          </div>

          {/* Rental Duration Calculator */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6C5D60]">Select Rental Duration</label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { days: 3, price: dress.rental_price_3day },
                { days: 5, price: dress.rental_price_5day },
                { days: 7, price: dress.rental_price_7day },
              ].map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => setDurationDays(opt.days)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    durationDays === opt.days ? 'border-[#6B1D2F] bg-[#6B1D2F] text-white' : 'border-[#E5DBD0] bg-[#FFFDF9] hover:border-[#C69C5E]'
                  }`}
                >
                  <p className="text-xs font-semibold">{opt.days} Days</p>
                  <p className="text-sm font-bold mt-0.5">{formatINR(opt.price)}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Size + Smart Fit Check */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#6C5D60]">Select Size</label>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setSizeModalOpen(true)} className="text-xs font-semibold text-[#6B1D2F] inline-flex items-center gap-1 hover:underline">
                  <Ruler className="w-3.5 h-3.5" /> Smart Size &amp; Custom Fit
                </button>
                <Link to={`/virtual-try-on?dress=${dress.slug}`} className="text-xs font-semibold text-[#A57C40] inline-flex items-center gap-1 hover:underline">
                  <Sparkles className="w-3.5 h-3.5" /> Virtual Fit Check
                </Link>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {dress.sizes?.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`px-4 py-2 rounded-xl border text-xs font-semibold transition-all ${
                    selectedSize === sz ? 'bg-[#6B1D2F] text-white border-[#6B1D2F]' : 'bg-[#FFFDF9] border-[#E5DBD0] hover:border-[#C69C5E]'
                  }`}
                >
                  {sz} ({dress.size_stock?.[sz] || 0} pcs)
                </button>
              ))}
            </div>
          </div>

          {/* Colour Selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6C5D60]">Available Colour</label>
            <div className="flex flex-wrap gap-2">
              {dress.colors?.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setSelectedColor(col)}
                  className={`px-4 py-1.5 rounded-full border text-xs font-medium ${
                    selectedColor === col ? 'border-[#6B1D2F] bg-[#E9C6CA]/35 text-[#6B1D2F] font-semibold' : 'border-[#E5DBD0] bg-[#FFFDF9]'
                  }`}
                >
                  {col}
                </button>
              ))}
            </div>
          </div>

          {/* Dates & Live Availability */}
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <label className="text-xs font-semibold text-[#6C5D60]">
                Event Date
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FFFDF9] px-2.5 py-2 text-xs text-[#23191B]"
                />
              </label>
              <label className="text-xs font-semibold text-[#6C5D60]">
                Rental Start
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FFFDF9] px-2.5 py-2 text-xs text-[#23191B]"
                />
              </label>
              <label className="text-xs font-semibold text-[#6C5D60]">
                Return Date
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FFFDF9] px-2.5 py-2 text-xs text-[#23191B]"
                />
              </label>
            </div>

            {availability && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  availability.available
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {availability.available ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                <span>{availability.reason}</span>
              </div>
            )}

            <AvailabilityCalendar
              bookedRanges={bookedRanges}
              selectedSize={selectedSize}
              sizeStock={dress.size_stock}
              startDate={startDate}
              endDate={endDate}
              onSelectStart={(iso) => setStartDate(iso)}
            />
          </div>

          {/* Complete Your Look Add-ons */}
          <CompleteYourLook selected={stylingAddons} onChange={setStylingAddons} />

          {/* Delivery PIN Quick Checker */}
          <div className="rounded-2xl border border-[#E5DBD0] bg-[#FFFDF9] p-4 space-y-2.5">
            <label className="text-xs font-semibold text-[#23191B] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#6B1D2F]" /> Check Delivery &amp; 30-Min Express Eligibility
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter 6-digit PIN (e.g. 110024)"
                className="flex-1 rounded-full border border-[#E5DBD0] bg-[#FAF8F4] px-4 py-2 text-xs outline-none focus:border-[#6B1D2F]"
              />
              <button type="button" onClick={checkPinDelivery} className="btn-champagne px-4 py-2 rounded-full text-xs font-semibold">
                Check PIN
              </button>
            </div>
            {pinStatus && (
              <div className="text-xs space-y-1 pt-1">
                <p className="font-semibold text-[#23191B]">{pinStatus.city} — {pinStatus.area}</p>
                <p className={pinStatus.express_30min_available ? 'text-emerald-800 font-semibold' : 'text-[#6C5D60]'}>
                  {pinStatus.express_30min_available ? '⚡ 30-Min Express Delivery Available! ' : ''}
                  {pinStatus.express_reason}
                </p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="sticky bottom-3 bg-[#FAF8F4]/95 backdrop-blur-md p-4 rounded-2xl border border-[#C69C5E] shadow-lg space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#6C5D60]">Rental + Styling ({formatINR(rentalPrice + stylingTotal)}) + Deposit ({formatINR(dress.security_deposit)})</span>
              <span className="text-base font-bold text-[#6B1D2F]">{formatINR(rentalPrice + stylingTotal + dress.security_deposit)}</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => handleBookOrCart(true)}
                className="btn-burgundy flex-1 py-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" /> Book Now
              </button>
              <button
                type="button"
                onClick={() => handleBookOrCart(false)}
                className="btn-champagne flex-1 py-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" /> Add to Cart
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const saved = await toggleWishlist(dress.id);
                    addToast(saved ? 'Saved to wishlist' : 'Removed from wishlist', 'success');
                  } catch (err) {
                    addToast(err.message, 'error');
                  }
                }}
                className="p-3 rounded-full border border-[#C69C5E] bg-[#FFFDF9] hover:bg-[#E9C6CA]/40"
                title="Save to Wishlist"
              >
                <Heart className={`w-4 h-4 text-[#6B1D2F] ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Couple Outfit Matching */}
      {partnerOutfit && (
        <section className="rounded-3xl bg-[#F2ECE4] border border-[#C69C5E]/60 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <img src={partnerOutfit.images?.[0]} alt={partnerOutfit.name} className="w-24 h-32 object-cover object-top rounded-2xl border border-[#C69C5E]" />
            <div className="space-y-1">
              <span className="text-[11px] uppercase tracking-widest font-semibold text-[#6B1D2F]">Couple Outfit Matching</span>
              <h3 className="font-display text-2xl font-semibold">{partnerOutfit.name}</h3>
              <p className="text-xs text-[#6C5D60]">{partnerOutfit.designer} • {formatINR(partnerOutfit.rental_price_3day)} / 3 days</p>
            </div>
          </div>
          <Link to={`/dress/${partnerOutfit.slug}`} className="btn-burgundy px-6 py-3 rounded-full text-xs font-semibold shrink-0">
            Coordinate Partner Outfit →
          </Link>
        </section>
      )}

      {/* Customer Reviews + Write Review */}
      <section className="grid lg:grid-cols-12 gap-8 pt-6 border-t border-[#E5DBD0]">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-3xl font-semibold">Verified Bride &amp; Fit Reviews ({reviews.length})</h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-[#6C5D60]">Be the first bride to review this couture silhouette.</p>
          ) : (
            <div className="space-y-4">
              {reviews.map((r) => (
                <div key={r.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-sm">{r.user_name}</p>
                      <p className="text-[11px] text-[#6C5D60]">
                        Quality {r.rating_quality}/5 • Fit {r.rating_fit}/5 • Delivery {r.rating_delivery}/5
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-[#C69C5E]">
                      {Array.from({ length: r.rating_overall }).map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-[#23191B]">{r.comment}</p>
                  {r.photo_url && r.photo_consent === 1 && (
                    <img src={assetUrl(r.photo_url)} alt="Customer bridal photo" className="w-28 h-36 object-cover object-top rounded-xl border border-[#E5DBD0]" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={submitReview} className="lg:col-span-5 rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-4 h-fit">
          <h3 className="font-display text-2xl font-semibold">Share Your Rental Experience</h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              { key: 'rating_overall', label: 'Overall Rating' },
              { key: 'rating_quality', label: 'Dress Quality' },
              { key: 'rating_fit', label: 'Fitting Experience' },
              { key: 'rating_delivery', label: 'Delivery Experience' },
            ].map((fld) => (
              <label key={fld.key} className="font-semibold text-[#6C5D60]">
                {fld.label}
                <select
                  value={reviewForm[fld.key]}
                  onChange={(e) => setReviewForm({ ...reviewForm, [fld.key]: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-xs text-[#23191B]"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} ★</option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <textarea
            rows={3}
            required
            value={reviewForm.comment}
            onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
            placeholder="Describe the craftsmanship, comfort, and fit..."
            className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] p-3 text-sm outline-none focus:border-[#6B1D2F]"
          />

          <div className="space-y-2 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-[#6B1D2F]">
              <Camera className="w-4 h-4" />
              <span>Upload outfit photo (optional)</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setReviewForm({ ...reviewForm, photo: e.target.files?.[0] || null })}
              />
            </label>
            {reviewForm.photo && <p className="text-[11px] text-[#6C5D60]">Selected: {reviewForm.photo.name}</p>}
            <label className="flex items-start gap-2 text-[11px] text-[#6C5D60]">
              <input
                type="checkbox"
                checked={reviewForm.photo_consent}
                onChange={(e) => setReviewForm({ ...reviewForm, photo_consent: e.target.checked })}
                className="mt-0.5 accent-[#6B1D2F]"
              />
              <span>I give consent to display my uploaded wedding/outfit photo on Noor &amp; Zari’s product gallery.</span>
            </label>
          </div>

          <button type="submit" disabled={submittingReview} className="btn-burgundy w-full py-2.5 rounded-full text-xs font-semibold">
            {submittingReview ? 'Submitting...' : 'Submit Review'}
          </button>
        </form>
      </section>

      {/* Similar Outfits */}
      {similar?.length > 0 && (
        <section className="space-y-6 pt-6 border-t border-[#E5DBD0]">
          <h2 className="font-display text-3xl font-semibold">Similar Couture Recommendations</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {similar.map((d) => <DressCard key={d.id} dress={d} />)}
          </div>
        </section>
      )}

      <SmartSizeModal
        isOpen={sizeModalOpen}
        onClose={() => setSizeModalOpen(false)}
        onApplySize={(sz, measurementsObj) => {
          if (dress.sizes.includes(sz)) setSelectedSize(sz);
          setCustomMeasurements(measurementsObj);
        }}
      />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, ArrowRight, ShoppingBag, Sparkles, Minus, Plus } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { apiRequest, assetUrl, formatINR } from '../services/api';

function addDaysIso(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function CartPage() {
  const { items, updateCartItem, removeFromCart } = useCart();
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    if (items.length === 0) {
      setQuote(null);
      return;
    }
    apiRequest('/bookings/quote', {
      method: 'POST',
      body: JSON.stringify({ items }),
    })
      .then(setQuote)
      .catch(() => {});
  }, [items]);

  const fallbackSubtotal = items.reduce((sum, i) => sum + Number(i.rental_price || 0) * Number(i.quantity || 1), 0);
  const fallbackStyling = items.reduce(
    (sum, i) => sum + (i.styling_addons || []).reduce((s, a) => s + Number(a.price || 0), 0),
    0
  );
  const fallbackDeposit = items.reduce((sum, i) => sum + Number(i.security_deposit || 0) * Number(i.quantity || 1), 0);

  const subtotalRental = quote?.subtotal_rental ?? fallbackSubtotal;
  const stylingTotal = quote?.styling_total ?? fallbackStyling;
  const depositTotal = quote?.security_deposit ?? fallbackDeposit;

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-5">
        <ShoppingBag className="w-12 h-12 text-[#C69C5E] mx-auto" />
        <h1 className="font-display text-4xl font-semibold">Your Bridal Rental Bag is Empty</h1>
        <p className="text-sm text-[#6C5D60]">Explore designer bridal lehengas, gowns, sarees, and wedding ensembles curated for your ceremony dates.</p>
        <Link to="/explore" className="btn-burgundy inline-flex items-center gap-2 px-7 py-3 rounded-full text-xs font-semibold">
          Explore Collection <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Trousseau Reservation</p>
        <h1 className="font-display text-4xl font-semibold mt-1">My Rental Bag ({items.length})</h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => {
            const qty = Number(item.quantity || 1);
            const addonSum = (item.styling_addons || []).reduce((s, a) => s + Number(a.price || 0), 0);
            return (
              <div key={item.cartKey} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-4 sm:p-5 flex gap-4">
                <img src={assetUrl(item.dress_image)} alt={item.dress_name} className="w-24 h-32 object-cover object-top rounded-xl shrink-0" />
                <div className="flex-1 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="uppercase tracking-wider text-[10px] text-[#A57C40] font-semibold">{item.designer}</p>
                      <Link to={`/dress/${item.slug}`} className="font-display text-xl font-semibold text-[#23191B] hover:text-[#6B1D2F]">
                        {item.dress_name}
                      </Link>
                    </div>
                    <button onClick={() => removeFromCart(item.cartKey)} aria-label="Remove item" className="text-[#6C5D60] hover:text-[#6B1D2F] p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[#6C5D60]">
                    Size: <strong>{item.size}</strong> • Shade: <strong>{item.color}</strong>
                  </p>
                  <p className="text-[#6C5D60]">
                    Dates: <strong>{item.start_date}</strong> to <strong>{item.end_date}</strong> (Event: {item.event_date})
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#E5DBD0] bg-[#FAF8F4] px-2.5 py-1">
                      <span className="text-[#6C5D60]">Qty:</span>
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => qty > 1 && updateCartItem(item.cartKey, { quantity: qty - 1 })}
                        className="p-0.5 rounded-full hover:bg-[#E5DBD0] disabled:opacity-40"
                        disabled={qty <= 1}
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-bold min-w-[14px] text-center">{qty}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => qty < 5 && updateCartItem(item.cartKey, { quantity: qty + 1 })}
                        className="p-0.5 rounded-full hover:bg-[#E5DBD0] disabled:opacity-40"
                        disabled={qty >= 5}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-[#6C5D60]">Duration:</span>
                      {[3, 5, 7].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => updateCartItem(item.cartKey, {
                            duration_days: d,
                            end_date: addDaysIso(item.start_date, d - 1),
                          })}
                          className={`px-2.5 py-1 rounded-full border font-semibold ${
                            Number(item.duration_days) === d ? 'bg-[#6B1D2F] text-white border-[#6B1D2F]' : 'border-[#E5DBD0] bg-[#FAF8F4]'
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>

                  {item.styling_addons?.length > 0 && (
                    <p className="text-[#6B1D2F] font-medium flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Add-ons: {item.styling_addons.map((a) => a.name).join(', ')} (+{formatINR(addonSum)})
                    </p>
                  )}
                  <div className="pt-1 flex flex-wrap items-center gap-4 font-semibold">
                    <span className="text-sm text-[#6B1D2F]">Unit Rent ({item.duration_days}d): {formatINR(item.rental_price)}</span>
                    <span className="text-[#6C5D60]">Deposit / pc: {formatINR(item.security_deposit)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="lg:col-span-4 rounded-3xl bg-[#FFFDF9] border border-[#C69C5E]/60 p-6 space-y-4 h-fit">
          <h2 className="font-display text-2xl font-semibold">Live Price Breakdown</h2>
          <div className="space-y-2.5 text-sm border-b border-[#EFE7DC] pb-4">
            <div className="flex justify-between"><span className="text-[#6C5D60]">Outfit Rental Subtotal</span><span className="font-semibold">{formatINR(subtotalRental)}</span></div>
            <div className="flex justify-between"><span className="text-[#6C5D60]">Makeup &amp; Styling Add-Ons</span><span className="font-semibold">{formatINR(stylingTotal)}</span></div>
            <div className="flex justify-between"><span className="text-[#6C5D60]">Refundable Security Deposit</span><span className="font-semibold">{formatINR(depositTotal)}</span></div>
          </div>
          <div className="flex justify-between text-base font-bold text-[#6B1D2F]">
            <span>Est. Payable</span>
            <span>{formatINR(subtotalRental + stylingTotal + depositTotal)}</span>
          </div>
          <p className="text-[11px] text-[#6C5D60]">Rates verified live with server catalog. Apply promo codes &amp; choose 30-min Express / Scheduled Delivery on checkout.</p>
          <Link to="/checkout" className="btn-burgundy w-full py-3 rounded-full text-xs font-semibold flex items-center justify-center gap-2">
            Proceed to Checkout <ArrowRight className="w-4 h-4" />
          </Link>
        </aside>
      </div>
    </div>
  );
}

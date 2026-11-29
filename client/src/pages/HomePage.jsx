import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Sparkles, ShieldCheck, Truck, Ruler, RotateCcw,
  Star, Tag, Instagram, Mail, Headphones, Wand2, HeartHandshake, IndianRupee
} from 'lucide-react';
import { apiRequest, formatINR } from '../services/api';
import DressCard from '../components/DressCard';
import { useToast } from '../context/ToastContext';

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [dresses, setDresses] = useState([]);
  const [budgetDresses, setBudgetDresses] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [wardrobeTab, setWardrobeTab] = useState('all');
  const [aiQuery, setAiQuery] = useState({ gender: 'women', occasion: 'Wedding Ceremony', budgetMax: 25000, preferredColor: 'Burgundy', styleVibe: 'Zardozi' });
  const [aiPicks, setAiPicks] = useState([]);
  const [loadingAi, setLoadingAi] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    Promise.all([
      apiRequest('/dresses/categories'),
      apiRequest('/dresses'),
      apiRequest('/dresses?maxPrice=1999&sort=featured'),
      apiRequest('/coupons'),
      apiRequest('/reviews/recent'),
    ])
      .then(([catRes, dressRes, budgetRes, couponRes, revRes]) => {
        setCategories(catRes.categories || []);
        setDresses(dressRes.dresses || []);
        setBudgetDresses((budgetRes.dresses || []).slice(0, 4));
        setCoupons(couponRes.coupons || []);
        setReviews(revRes.reviews || []);
      })
      .catch(() => {});
  }, []);

  const runAiCurator = async (e) => {
    e?.preventDefault();
    setLoadingAi(true);
    try {
      const res = await apiRequest('/dresses/ai-recommend', {
        method: 'POST',
        body: JSON.stringify(aiQuery),
      });
      setAiPicks(res.recommendations || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoadingAi(false);
    }
  };

  const subscribeNewsletter = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/support/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail }),
      });
      addToast(res.message, 'success');
      setNewsletterEmail('');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const featured = dresses.filter((d) => d.is_featured).slice(0, 4);
  const trending = dresses.filter((d) => d.is_trending).slice(0, 4);
  const bestsellers = dresses.filter((d) => d.is_bestseller).slice(0, 4);
  const budgetPicks = dresses.filter((d) => d.rental_price_3day <= 1999).slice(0, 4);

  return (
    <div className="space-y-20 pb-8">
      {/* 1. Hero Banner */}
      <section className="relative overflow-hidden bg-[#23191B] text-[#FAF8F4]">
        <div className="absolute inset-0">
          <img
            src="/images/hero-bridal.jpg"
            alt="Luxury Indian Bride in Burgundy & Champagne Zardozi Lehenga"
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#23191B]/95 via-[#23191B]/65 to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-36">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FAF8F4]/10 border border-[#C69C5E]/50 backdrop-blur-md text-xs uppercase tracking-[0.22em] text-[#E9C6CA]">
              <Sparkles className="w-3.5 h-3.5 text-[#C69C5E]" />
              Look Like a Dream. Pay Only for the Occasion.
            </div>
            <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold leading-[1.04] tracking-tight text-[#FAF8F4]">
              Your Dream Outfit, Without the Dream Price.
            </h1>
            <p className="text-lg sm:text-xl text-[#E9C6CA] font-light tracking-wide">
              Rent Luxury. Celebrate Beautifully.
            </p>
            <p className="text-sm sm:text-base text-[#E5DBD0]/85 max-w-xl leading-relaxed">
              Curated designer bridal lehengas, cathedral gowns, and heirloom sarees worth ₹1L–₹5L—yours to wear for 3 to 7 days with custom margin fitting, bridal styling, and refundable security deposits.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/explore?gender=women"
                className="btn-champagne px-7 py-3.5 rounded-full text-sm font-semibold inline-flex items-center gap-2"
              >
                Shop Women
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/explore?gender=men"
                className="px-7 py-3.5 rounded-full text-sm font-semibold border border-[#E9C6CA]/60 bg-[#6B1D2F]/80 hover:bg-[#6B1D2F] text-[#FAF8F4] backdrop-blur-md transition-all"
              >
                Shop Men
              </Link>
              <Link
                to="/virtual-try-on"
                className="px-5 py-3.5 rounded-full text-sm font-medium text-[#E9C6CA] hover:text-white underline underline-offset-4"
              >
                Try Virtual Fit Check →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 11 Dress Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Curated Couture Wardrobe</p>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#23191B] mt-1">
              Shop by Ceremony &amp; Silhouette
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-full bg-[#F2ECE4] border border-[#E5DBD0] p-1 text-xs font-semibold">
              {[
                { id: 'all', label: 'All' },
                { id: 'women', label: 'Women' },
                { id: 'men', label: 'Men' },
              ].map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWardrobeTab(w.id)}
                  className={`px-3.5 py-1.5 rounded-full transition-colors ${
                    wardrobeTab === w.id ? 'bg-[#6B1D2F] text-white' : 'text-[#6C5D60]'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
            <Link to="/explore" className="text-sm font-semibold text-[#6B1D2F] inline-flex items-center gap-1.5 hover:underline">
              View all categories <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {categories
            .filter((cat) => {
              if (wardrobeTab === 'men') return cat.slug === 'mens-wedding-wear';
              if (wardrobeTab === 'women') return cat.slug !== 'mens-wedding-wear';
              return true;
            })
            .map((cat) => (
            <Link
              key={cat.slug}
              to={`/explore?category=${cat.slug}`}
              className="group relative rounded-2xl overflow-hidden aspect-[4/5] border border-[#E5DBD0] bg-[#F2ECE4]"
            >
              <img
                src={cat.image_url}
                alt={cat.name}
                loading="lazy"
                className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#23191B]/90 via-[#23191B]/25 to-transparent" />
              <div className="absolute bottom-0 inset-x-0 p-4 text-[#FAF8F4]">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#E9C6CA]">{cat.tagline}</p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold mt-0.5">{cat.name}</h3>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Featured Bridal Collections */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Signature Edit</p>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#23191B] mt-1">
              Featured Bridal Collections
            </h2>
          </div>
          <Link to="/bridal-collection" className="text-sm font-semibold text-[#6B1D2F] hover:underline">
            Explore Bridal Vault →
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {featured.map((d) => (
            <DressCard key={d.id} dress={d} />
          ))}
        </div>
      </section>

      {/* 3b. Budget Under ₹2000 Section */}
      {budgetPicks.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-8">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 border border-green-200 text-[11px] font-semibold uppercase tracking-widest text-green-700 mb-2">
                💚 Best Value
              </span>
              <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Celebrate Without Overspending</p>
              <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#23191B] mt-1">
                Under ₹2,000 — Look Amazing, Spend Smart
              </h2>
              <p className="text-sm text-[#6C5D60] mt-1">Premium outfits starting at just ₹799 for 3 days.</p>
            </div>
            <Link
              to="/explore?maxPrice=1999&sort=price_asc"
              className="text-sm font-semibold text-[#6B1D2F] inline-flex items-center gap-1.5 hover:underline whitespace-nowrap"
            >
              View All Budget Picks <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {budgetPicks.map((d) => (
              <DressCard key={d.id} dress={d} />
            ))}
          </div>
        </section>
      )}

      {/* 4. AI Outfit Recommendation Curator */}
      <section className="bg-[#F2ECE4] border-y border-[#E5DBD0] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDF9] border border-[#C69C5E] text-[11px] font-semibold uppercase tracking-widest text-[#6B1D2F]">
                <Wand2 className="w-3.5 h-3.5 text-[#C69C5E]" /> Personalized Stylist Engine
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#23191B]">
                Find Your Ideal Look in Seconds
              </h2>
              <p className="text-sm text-[#6C5D60] leading-relaxed">
                Tell our couture matching engine your wedding ceremony, rental budget, colour mood, and embroidery preference.
              </p>

              <form onSubmit={runAiCurator} className="space-y-3 bg-[#FFFDF9] p-5 rounded-2xl border border-[#E5DBD0]">
                <div className="flex rounded-full bg-[#F2ECE4] p-1 text-xs font-semibold">
                  {[
                    { id: 'women', label: 'For Women' },
                    { id: 'men', label: 'For Men' },
                    { id: 'all', label: 'Both' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setAiQuery({ ...aiQuery, gender: g.id })}
                      className={`flex-1 py-1.5 rounded-full transition-colors ${
                        aiQuery.gender === g.id ? 'bg-[#6B1D2F] text-white' : 'text-[#6C5D60]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-semibold text-[#6C5D60]">
                    Occasion
                    <select
                      value={aiQuery.occasion}
                      onChange={(e) => setAiQuery({ ...aiQuery, occasion: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
                    >
                      <option>Wedding Ceremony</option>
                      <option>Reception</option>
                      <option>Engagement</option>
                      <option>Mehndi</option>
                      <option>Haldi</option>
                      <option>Sangeet</option>
                      <option>Cocktail</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#6C5D60]">
                    Max 3-Day Budget (₹)
                    <input
                      type="number"
                      step="1000"
                      value={aiQuery.budgetMax}
                      onChange={(e) => setAiQuery({ ...aiQuery, budgetMax: Number(e.target.value) })}
                      className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#6C5D60]">
                    Preferred Shade
                    <select
                      value={aiQuery.preferredColor}
                      onChange={(e) => setAiQuery({ ...aiQuery, preferredColor: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
                    >
                      <option value="Burgundy">Burgundy / Crimson</option>
                      <option value="Ivory">Ivory / Pearl</option>
                      <option value="Rose">Rose Pink</option>
                      <option value="Champagne">Champagne Gold</option>
                      <option value="Emerald">Emerald Green</option>
                      <option value="Marigold">Marigold Yellow</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#6C5D60]">
                    Craft / Vibe
                    <select
                      value={aiQuery.styleVibe}
                      onChange={(e) => setAiQuery({ ...aiQuery, styleVibe: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
                    >
                      <option value="Zardozi">Royal Zardozi</option>
                      <option value="Chikankari">Chikankari &amp; Pearl</option>
                      <option value="Mirror">Mirror Work</option>
                      <option value="Sequin">Sangeet Shimmer</option>
                      <option value="Velvet">Velvet Glamour</option>
                    </select>
                  </label>
                </div>
                <button type="submit" disabled={loadingAi} className="btn-burgundy w-full py-2.5 rounded-full text-xs font-semibold">
                  {loadingAi ? 'Curating Outfits...' : 'Get Personalized Recommendations'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-7">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(aiPicks.length ? aiPicks : featured.slice(0, 2)).map((item) => (
                  <div key={item.id} className="bg-[#FFFDF9] rounded-2xl border border-[#E5DBD0] overflow-hidden flex gap-3 p-3 items-center">
                    <img src={item.images?.[0]} alt={item.name} className="w-24 h-32 object-cover object-top rounded-xl shrink-0" />
                    <div className="space-y-1 min-w-0">
                      {item.match_score && (
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[#6B1D2F] text-[#FAF8F4] text-[10px] font-semibold">
                          {item.match_score}% Match
                        </span>
                      )}
                      <p className="text-[10px] uppercase tracking-wider text-[#A57C40] font-semibold truncate">{item.designer}</p>
                      <h4 className="font-display text-lg font-semibold leading-tight line-clamp-2">{item.name}</h4>
                      <p className="text-xs font-bold text-[#6B1D2F]">{formatINR(item.rental_price_3day)} <span className="font-normal text-[#6C5D60]">/ 3 days</span></p>
                      {item.match_reasons?.[0] && <p className="text-[11px] text-[#6C5D60]">{item.match_reasons[0]}</p>}
                      <Link to={`/dress/${item.slug}`} className="inline-block text-xs font-semibold text-[#6B1D2F] underline pt-1">
                        Preview &amp; Check Dates →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Trending & Best-Selling Designer Dresses */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        <div>
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Most Booked This Season</p>
              <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#23191B] mt-1">
                Trending Rental Outfits
              </h2>
            </div>
            <Link to="/explore?sort=rating" className="text-sm font-semibold text-[#6B1D2F] hover:underline">
              Explore All →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {trending.map((d) => (
              <DressCard key={d.id} dress={d} />
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Bride Favorites</p>
              <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#23191B] mt-1">
                Best-Selling Designer Dresses
              </h2>
            </div>
            <Link to="/wedding-collection" className="text-sm font-semibold text-[#6B1D2F] hover:underline">
              Wedding Collection →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {bestsellers.map((d) => (
              <DressCard key={d.id} dress={d} />
            ))}
          </div>
        </div>
      </section>

      {/* 6. How It Works & Why Choose Us */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#6B1D2F] text-[#FAF8F4] p-8 sm:p-12 lg:p-16 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="text-xs uppercase tracking-[0.28em] text-[#E9C6CA]">Seamless Couture Rental</p>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold">How Noor &amp; Zari Works</h2>
            <p className="text-sm text-[#E5DBD0]/85">From selecting your dream silhouette to effortless post-wedding pickup.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { step: '01', title: 'Explore & Smart Fit', desc: 'Pick your outfit, check real-time calendar dates, and enter measurements for complimentary margin tailoring.' },
              { step: '02', title: 'Complete Your Look', desc: 'Add bridal makeup, Kundan Polki jewellery, or pre-pleated dupatta draping right inside your booking.' },
              { step: '03', title: 'Express or Scheduled Delivery', desc: 'Receive a sanitized, steam-pressed couture garment bag (30-min express in eligible metro hubs).' },
              { step: '04', title: 'Celebrate & Easy Return', desc: 'Schedule doorstep pickup after your ceremony. Dry cleaning is on us & security deposits refund in 24–48 hrs.' },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl bg-white/10 border border-white/15 p-6 space-y-2.5">
                <span className="font-display text-3xl font-semibold text-[#C69C5E]">{item.step}</span>
                <h3 className="font-display text-2xl font-semibold">{item.title}</h3>
                <p className="text-xs text-[#E5DBD0]/85 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-6 border-t border-white/15 text-xs">
            {[
              { icon: ShieldCheck, title: '12-Point Sanitization', sub: 'French dry-cleaned & UV-steamed' },
              { icon: Ruler, title: 'Reversible Tailoring', sub: 'Custom fit up to 1.5" margins' },
              { icon: Truck, title: '30-Min Hub Express', sub: 'Where hub stock & rider align' },
              { icon: RotateCcw, title: '100% Deposit Guarantee', sub: 'Fast transparent refund policy' },
            ].map((w) => (
              <div key={w.title} className="flex items-start gap-3">
                <w.icon className="w-5 h-5 text-[#E9C6CA] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">{w.title}</p>
                  <p className="text-[#E5DBD0]/75 mt-0.5">{w.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Special Discount Offers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Wedding Season Perks</p>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#23191B] mt-1">
              Exclusive Offers &amp; Promo Codes
            </h2>
          </div>
          <Link to="/offers" className="text-sm font-semibold text-[#6B1D2F] hover:underline">
            View All Offers →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {coupons.map((c) => (
            <div key={c.id} className="rounded-2xl border border-[#C69C5E]/60 bg-[#FFFDF9] p-5 flex flex-col justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest font-semibold text-[#6B1D2F] bg-[#E9C6CA]/40 px-2.5 py-1 rounded-full">
                  <Tag className="w-3 h-3" /> {c.tag.replace('_', ' ')}
                </span>
                <h3 className="font-display text-xl font-semibold mt-3">{c.title}</h3>
                <p className="text-xs text-[#6C5D60] mt-1">{c.description}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#EFE7DC]">
                <code className="text-xs font-bold tracking-wider bg-[#F2ECE4] px-3 py-1.5 rounded-lg text-[#6B1D2F]">
                  {c.code}
                </code>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(c.code);
                    addToast(`Copied promo code ${c.code}`, 'success');
                  }}
                  className="text-xs font-semibold text-[#A57C40] hover:text-[#6B1D2F]"
                >
                  Copy Code
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Customer Reviews & Instagram Bridal Gallery */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        <div>
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Real Brides, Real Stories</p>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#23191B] mt-1">
              Loved Across 1,200+ Celebrations
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.slice(0, 3).map((r) => (
              <div key={r.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-[#C69C5E]">
                    {Array.from({ length: r.rating_overall }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-[#6B1D2F]">Verified Rental</span>
                </div>
                <p className="text-sm text-[#23191B] leading-relaxed italic">“{r.comment}”</p>
                <div className="pt-2 border-t border-[#EFE7DC] flex items-center justify-between text-xs">
                  <span className="font-semibold">{r.user_name}</span>
                  <Link to={`/dress/${r.dress_slug}`} className="text-[#A57C40] hover:underline truncate max-w-[160px]">
                    {r.dress_name}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Instagram Gallery */}
        <div>
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold inline-flex items-center gap-1.5">
                <Instagram className="w-3.5 h-3.5" /> @NoorAndZariBrides
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold mt-1">As Seen on Real Weddings</h2>
            </div>
            <Link to="/virtual-try-on" className="text-xs font-semibold text-[#6B1D2F] hover:underline">
              Preview Yourself in Couture →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              '/images/dress-bridal-lehenga-1.jpg',
              '/images/makeup-bridal.jpg',
              '/images/dress-bridal-lehenga-2.jpg',
              '/images/dress-sangeet-1.jpg',
              '/images/dress-reception-1.jpg',
              '/images/dress-mens-1.jpg',
            ].map((src, i) => (
              <div key={i} className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#E5DBD0] group">
                <img src={src} alt="Noor and Zari bridal gallery" loading="lazy" className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Newsletter & Customer Support CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#F2ECE4] border border-[#C69C5E]/50 p-8 sm:p-12 grid md:grid-cols-2 gap-8 items-center">
          <div className="space-y-3">
            <h3 className="font-display text-3xl sm:text-4xl font-semibold text-[#23191B]">
              Unlock Early Trousseau Drops &amp; Styling Help
            </h3>
            <p className="text-sm text-[#6C5D60]">
              Subscribe for private bridal previews, seasonal discounts, or speak directly with a couture stylist.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/contact" className="btn-burgundy px-5 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2">
                <Headphones className="w-4 h-4" /> Customer Support Desk
              </Link>
              <Link to="/makeup-styling" className="px-5 py-2.5 rounded-full border border-[#6B1D2F] text-[#6B1D2F] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#6B1D2F]/5">
                <HeartHandshake className="w-4 h-4" /> Bridal Makeup &amp; Styling
              </Link>
            </div>
          </div>
          <form onSubmit={subscribeNewsletter} className="bg-[#FFFDF9] p-5 rounded-2xl border border-[#E5DBD0] space-y-3">
            <label className="text-xs font-semibold text-[#6C5D60] block">Email for Private Offers</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-[#A57C40] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="bride@example.com"
                  className="w-full rounded-full border border-[#E5DBD0] bg-[#FAF8F4] pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#6B1D2F]"
                />
              </div>
              <button type="submit" className="btn-champagne px-6 py-2.5 rounded-full text-xs font-semibold shrink-0">
                Join Atelier
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}

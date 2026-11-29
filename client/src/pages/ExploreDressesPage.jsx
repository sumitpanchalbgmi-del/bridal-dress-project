import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { SlidersHorizontal, RotateCcw, Search, Clock, X, ChevronDown, ChevronUp } from 'lucide-react';
import { apiRequest, formatINR } from '../services/api';
import DressCard from '../components/DressCard';
import { useCart } from '../context/CartContext';

const SIZES = ['all', 'XS', 'S', 'M', 'L', 'XL', 'XXL'];
const COLORS = ['all', 'Burgundy', 'Ivory', 'Champagne', 'Rose', 'Emerald', 'Marigold', 'Mauve', 'Mint', 'Coral', 'Lavender', 'Peach', 'Navy', 'Beige', 'Blue', 'Yellow', 'White'];

export default function ExploreDressesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { recentlyViewed } = useCart();

  const [categories, setCategories] = useState([]);
  const [designers, setDesigners] = useState([]);
  const [occasions, setOccasions] = useState([]);
  const [dresses, setDresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false); // mobile filter drawer

  const [filters, setFilters] = useState({
    gender: searchParams.get('gender') || 'all',
    category: searchParams.get('category') || 'all',
    search: searchParams.get('search') || '',
    size: 'all',
    color: 'all',
    occasion: 'all',
    designer: 'all',
    duration: '3',
    minPrice: '',
    maxPrice: '',
    availableStart: '',
    availableEnd: '',
    sort: searchParams.get('sort') || 'featured',
  });

  useEffect(() => {
    const gen = searchParams.get('gender');
    const cat = searchParams.get('category');
    const q = searchParams.get('search');
    setFilters((prev) => ({
      ...prev,
      gender: gen || 'all',
      ...(cat ? { category: cat } : {}),
      ...(q !== null ? { search: q } : {}),
    }));
  }, [searchParams]);

  useEffect(() => {
    apiRequest('/dresses/categories').then((res) => setCategories(res.categories || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') params.set(k, v);
    });
    apiRequest(`/dresses?${params.toString()}`)
      .then((res) => {
        setDresses(res.dresses || []);
        setDesigners(res.designers || []);
        setOccasions(res.occasions || []);
      })
      .finally(() => setLoading(false));
  }, [filters]);

  const resetFilters = () => {
    setFilters({
      gender: 'all',
      category: 'all',
      search: '',
      size: 'all',
      color: 'all',
      occasion: 'all',
      designer: 'all',
      duration: '3',
      minPrice: '',
      maxPrice: '',
      availableStart: '',
      availableEnd: '',
      sort: 'featured',
    });
    setSearchParams({});
    setFilterOpen(false);
  };

  const FilterPanel = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-[#EFE7DC]">
        <span className="inline-flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="w-4 h-4 text-[#6B1D2F]" /> Filters
        </span>
        <button onClick={resetFilters} className="text-xs text-[#6B1D2F] inline-flex items-center gap-1 hover:underline">
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>

      <label className="block text-xs font-semibold text-[#6C5D60]">
        Wardrobe (Men / Women)
        <select
          value={filters.gender}
          onChange={(e) => setFilters({ ...filters, gender: e.target.value })}
          className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
        >
          <option value="all">All (Women &amp; Men)</option>
          <option value="women">Women</option>
          <option value="men">Men</option>
        </select>
      </label>

      <label className="block text-xs font-semibold text-[#6C5D60]">
        Size
        <select
          value={filters.size}
          onChange={(e) => setFilters({ ...filters, size: e.target.value })}
          className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
        >
          {SIZES.map((s) => (
            <option key={s} value={s}>{s === 'all' ? 'All Sizes (XS–XXL)' : `Size ${s}`}</option>
          ))}
        </select>
      </label>

      <label className="block text-xs font-semibold text-[#6C5D60]">
        Colour Palette
        <select
          value={filters.color}
          onChange={(e) => setFilters({ ...filters, color: e.target.value })}
          className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
        >
          {COLORS.map((c) => (
            <option key={c} value={c}>{c === 'all' ? 'All Colours' : c}</option>
          ))}
        </select>
      </label>

      <label className="block text-xs font-semibold text-[#6C5D60]">
        Occasion
        <select
          value={filters.occasion}
          onChange={(e) => setFilters({ ...filters, occasion: e.target.value })}
          className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
        >
          <option value="all">All Occasions</option>
          {occasions.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      </label>

      <label className="block text-xs font-semibold text-[#6C5D60]">
        Designer Label
        <select
          value={filters.designer}
          onChange={(e) => setFilters({ ...filters, designer: e.target.value })}
          className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
        >
          <option value="all">All Designers</option>
          {designers.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </label>

      <label className="block text-xs font-semibold text-[#6C5D60]">
        Rental Duration Pricing
        <select
          value={filters.duration}
          onChange={(e) => setFilters({ ...filters, duration: e.target.value })}
          className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
        >
          <option value="3">3 Days Rental</option>
          <option value="5">5 Days Rental</option>
          <option value="7">7 Days Rental</option>
        </select>
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs font-semibold text-[#6C5D60]">
          Min ₹
          <input
            type="number"
            placeholder="999"
            value={filters.minPrice}
            onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-2.5 py-2 text-xs text-[#23191B]"
          />
        </label>
        <label className="block text-xs font-semibold text-[#6C5D60]">
          Max ₹
          <input
            type="number"
            placeholder="35000"
            value={filters.maxPrice}
            onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-2.5 py-2 text-xs text-[#23191B]"
          />
        </label>
      </div>

      <div className="space-y-2 pt-2 border-t border-[#EFE7DC]">
        <p className="text-xs font-semibold text-[#23191B]">Check Availability Dates</p>
        <label className="block text-[11px] text-[#6C5D60]">
          Start Date
          <input
            type="date"
            value={filters.availableStart}
            onChange={(e) => setFilters({ ...filters, availableStart: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#23191B]"
          />
        </label>
        <label className="block text-[11px] text-[#6C5D60]">
          Return Date
          <input
            type="date"
            value={filters.availableEnd}
            onChange={(e) => setFilters({ ...filters, availableEnd: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#23191B]"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E5DBD0] pb-5">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Luxury Rental Wardrobe</p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#23191B] mt-1">
            Explore Designer Outfits
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-[#6C5D60] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Search designer, fabric..."
              className="rounded-full border border-[#E5DBD0] bg-[#FFFDF9] pl-10 pr-4 py-2 text-sm outline-none focus:border-[#6B1D2F] w-full"
            />
          </div>
          <select
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
            className="rounded-full border border-[#E5DBD0] bg-[#FFFDF9] px-3 py-2 text-sm flex-shrink-0"
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      {/* Men / Women Toggle + Category Pills */}
      <div className="space-y-3">
        <div className="inline-flex rounded-full bg-[#F2ECE4] border border-[#E5DBD0] p-1 text-xs font-semibold flex-wrap">
          {[
            { id: 'all', label: 'All Outfits' },
            { id: 'women', label: "Women's Couture" },
            { id: 'men', label: "Men's Wedding Wear" },
          ].map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setFilters((prev) => ({
                  ...prev,
                  gender: g.id,
                  category: g.id === 'men' ? 'mens-wedding-wear' : (prev.category === 'mens-wedding-wear' && g.id === 'women' ? 'all' : prev.category),
                }));
              }}
              className={`px-3 sm:px-4 py-2 rounded-full transition-colors ${
                filters.gender === g.id ? 'bg-[#6B1D2F] text-white' : 'text-[#6C5D60] hover:text-[#23191B]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          <button
            onClick={() => setFilters({ ...filters, category: 'all' })}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors flex-shrink-0 ${
              filters.category === 'all' ? 'bg-[#6B1D2F] text-white border-[#6B1D2F]' : 'bg-[#FFFDF9] border-[#E5DBD0] hover:border-[#C69C5E]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              onClick={() => setFilters({ ...filters, category: cat.slug })}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors flex-shrink-0 ${
                filters.category === cat.slug ? 'bg-[#6B1D2F] text-white border-[#6B1D2F]' : 'bg-[#FFFDF9] border-[#E5DBD0] hover:border-[#C69C5E]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Filter Toggle Button */}
      <div className="lg:hidden">
        <button
          onClick={() => setFilterOpen((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[#E5DBD0] bg-[#FFFDF9] text-sm font-semibold text-[#23191B]"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#6B1D2F]" />
            Filters
          </span>
          {filterOpen ? <ChevronUp className="w-4 h-4 text-[#6C5D60]" /> : <ChevronDown className="w-4 h-4 text-[#6C5D60]" />}
        </button>

        {filterOpen && (
          <div className="mt-2 bg-[#FFFDF9] border border-[#E5DBD0] rounded-2xl p-4">
            <FilterPanel />
          </div>
        )}
      </div>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Sidebar — desktop only */}
        <aside className="hidden lg:block lg:col-span-3 space-y-5 bg-[#FFFDF9] border border-[#E5DBD0] rounded-2xl p-5 h-fit sticky top-24">
          <FilterPanel />
        </aside>

        {/* Results */}
        <div className="lg:col-span-9 space-y-6">
          <div className="flex items-center justify-between text-xs text-[#6C5D60]">
            <span>Showing <strong className="text-[#23191B]">{dresses.length}</strong> designer outfits</span>
            {filters.availableStart && filters.availableEnd && (
              <span className="text-[#6B1D2F] font-semibold hidden sm:block">
                Availability: {filters.availableStart} → {filters.availableEnd}
              </span>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-72 sm:h-96 rounded-2xl bg-[#F2ECE4] animate-pulse" />
              ))}
            </div>
          ) : dresses.length === 0 ? (
            <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-8 sm:p-12 text-center space-y-3">
              <h3 className="font-display text-xl sm:text-2xl font-semibold">No outfits matched those filters</h3>
              <p className="text-sm text-[#6C5D60]">Try broadening your size, date window, or price range.</p>
              <button onClick={resetFilters} className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold">
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {dresses.map((d) => (
                <DressCard key={d.id} dress={d} />
              ))}
            </div>
          )}

          {recentlyViewed.length > 0 && (
            <div className="pt-8 border-t border-[#E5DBD0]">
              <h3 className="font-display text-xl sm:text-2xl font-semibold flex items-center gap-2 mb-4">
                <Clock className="w-5 h-5 text-[#A57C40]" /> Recently Viewed
              </h3>
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3">
                {recentlyViewed.map((rv) => (
                  <Link key={rv.id} to={`/dress/${rv.slug}`} className="rounded-xl border border-[#E5DBD0] bg-[#FFFDF9] p-2 hover:border-[#C69C5E] transition-colors">
                    <img src={rv.image} alt={rv.name} className="w-full aspect-[3/4] object-cover object-top rounded-lg" />
                    <p className="text-[10px] sm:text-xs font-semibold mt-1.5 line-clamp-1">{rv.name}</p>
                    <p className="text-[10px] text-[#6B1D2F] font-semibold">{formatINR(rv.rental_price_3day)}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, Plus, Trash2, TrendingUp, Package, Users, Tag,
  MessageSquare, RotateCcw, Edit3, IndianRupee, Upload, X, Save,
  Layers, Search, Percent, CheckCircle2, AlertTriangle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatINR } from '../services/api';

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const SAMPLE_ATELIER_IMAGES = [
  '/images/dress-bridal-lehenga-1.jpg',
  '/images/dress-bridal-lehenga-2.jpg',
  '/images/dress-wedding-gown-1.jpg',
  '/images/dress-reception-1.jpg',
  '/images/dress-engagement-1.jpg',
  '/images/dress-mehndi-1.jpg',
  '/images/dress-haldi-1.jpg',
  '/images/dress-sangeet-1.jpg',
  '/images/dress-saree-1.jpg',
  '/images/dress-indowestern-1.jpg',
  '/images/dress-party-1.jpg',
  '/images/dress-mens-1.jpg',
  '/images/dress-mens-2.jpg',
  '/images/dress-mens-3.jpg',
  '/images/dress-mens-4.jpg',
  '/images/dress-mens-5.jpg',
  '/images/dress-mens-6.jpg',
  '/images/dress-mens-7.jpg',
  '/images/dress-mens-8.jpg',
  '/images/dress-mens-9.jpg',
  '/images/dress-mens-10.jpg',
];

const EMPTY_DRESS = {
  name: '',
  designer: '',
  category_slug: 'bridal-lehenga',
  gender: 'women',
  occasion: 'Wedding Ceremony',
  original_price: 250000,
  rental_price_3day: 14999,
  rental_price_5day: 19499,
  rental_price_7day: 23999,
  security_deposit: 8000,
  sizes: ['XS', 'S', 'M', 'L', 'XL'],
  size_stock: { XS: 1, S: 2, M: 2, L: 2, XL: 1, XXL: 0 },
  colorsText: 'Champagne Gold, Ivory White',
  fabric: 'Pure Silk',
  embroidery: 'Handcrafted Zardozi',
  description: '',
  images: ['/images/dress-bridal-lehenga-1.jpg'],
  jewelleryText: 'Kundan Polki Choker, Matching Maang Tikka',
  is_featured: true,
  is_trending: false,
  is_bestseller: false,
};

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [tab, setTab] = useState('analytics');
  const [analytics, setAnalytics] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);

  // Add Outfit State
  const [newDress, setNewDress] = useState(EMPTY_DRESS);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  // Inventory Search & Inline Rate Editing State
  const [invSearch, setInvSearch] = useState('');
  const [invCat, setInvCat] = useState('all');
  const [invGender, setInvGender] = useState('all');
  const [rateDrafts, setRateDrafts] = useState({});
  const [savingRateId, setSavingRateId] = useState(null);

  // Bulk Rate Adjust State
  const [bulkCat, setBulkCat] = useState('all');
  const [bulkPct, setBulkPct] = useState(10);

  // Edit Outfit Modal State
  const [editingDress, setEditingDress] = useState(null);

  // Category Form State
  const [newCategory, setNewCategory] = useState({ name: '', tagline: '', description: '', image_url: '/images/dress-bridal-lehenga-1.jpg', is_bridal: false });

  // Coupon Form State
  const [newCoupon, setNewCoupon] = useState({ code: '', title: '', discount_type: 'PERCENT', discount_value: 15, max_discount: 5000, min_order: 5000, valid_until: '2026-12-31' });

  // Return Inspection Drafts
  const [returnDrafts, setReturnDrafts] = useState({});

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const [an, ov] = await Promise.all([apiRequest('/admin/analytics'), apiRequest('/admin/overview')]);
      setAnalytics(an);
      setOverview(ov);

      const drafts = {};
      for (const d of ov.dresses || []) {
        drafts[d.id] = {
          original_price: d.original_price,
          rental_price_3day: d.rental_price_3day,
          rental_price_5day: d.rental_price_5day,
          rental_price_7day: d.rental_price_7day,
          security_deposit: d.security_deposit,
        };
      }
      setRateDrafts(drafts);

      const retDrafts = {};
      for (const r of ov.returns || []) {
        retDrafts[r.id] = {
          status: r.status,
          damage_fee: r.damage_fee || 0,
          late_fee: r.late_fee || 0,
          condition_notes: r.condition_notes || '',
        };
      }
      setReturnDrafts(retDrafts);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') loadAdmin();
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-[#6B1D2F] mx-auto" />
        <h1 className="font-display text-4xl font-semibold">Atelier Admin Access Required</h1>
        <p className="text-sm text-[#6C5D60]">
          Please sign in with an administrator account to add outfits, change rental rates, and manage bookings, returns, and analytics.
        </p>
        <Link to="/auth?redirect=/admin" className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold inline-block">
          Sign In as Admin
        </Link>
      </div>
    );
  }

  const handleImageUpload = async (file, isEdit = false) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest('/admin/upload', { method: 'POST', body: fd });
      if (isEdit) {
        setEditingDress((prev) => ({ ...prev, images: [...(prev.images || []), res.url] }));
      } else {
        setNewDress((prev) => ({ ...prev, images: [...(prev.images || []), res.url] }));
      }
      addToast('Outfit image uploaded!', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const createDress = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...newDress,
        colors: newDress.colorsText.split(',').map((c) => c.trim()).filter(Boolean),
        matching_jewellery: newDress.jewelleryText.split(',').map((j) => j.trim()).filter(Boolean),
      };
      await apiRequest('/admin/dresses', { method: 'POST', body: JSON.stringify(payload) });
      addToast('New couture outfit published to catalog!', 'success');
      setNewDress(EMPTY_DRESS);
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const saveQuickRates = async (dressId) => {
    const draft = rateDrafts[dressId];
    if (!draft) return;
    setSavingRateId(dressId);
    try {
      await apiRequest(`/admin/dresses/${dressId}/rates`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      addToast('Outfit rates updated & live on store!', 'success');
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingRateId(null);
    }
  };

  const applyBulkRates = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/admin/dresses/bulk-rates', {
        method: 'POST',
        body: JSON.stringify({ category_slug: bulkCat, percent_change: Number(bulkPct) }),
      });
      addToast(`Updated rates for ${res.updatedCount} outfit(s) (${bulkPct > 0 ? '+' : ''}${bulkPct}%)`, 'success');
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const saveEditedDress = async (e) => {
    e.preventDefault();
    if (!editingDress) return;
    try {
      const payload = {
        ...editingDress,
        colors: typeof editingDress.colorsText === 'string'
          ? editingDress.colorsText.split(',').map((c) => c.trim()).filter(Boolean)
          : editingDress.colors,
        matching_jewellery: typeof editingDress.jewelleryText === 'string'
          ? editingDress.jewelleryText.split(',').map((j) => j.trim()).filter(Boolean)
          : editingDress.matching_jewellery,
      };
      await apiRequest(`/admin/dresses/${editingDress.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      addToast('Outfit details & rates updated!', 'success');
      setEditingDress(null);
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const deleteDress = async (id, name) => {
    if (!window.confirm(`Remove or archive "${name}" from the storefront?`)) return;
    try {
      const res = await apiRequest(`/admin/dresses/${id}`, { method: 'DELETE' });
      addToast(res.message || 'Outfit removed from catalog', 'info');
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const createCategory = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/categories', { method: 'POST', body: JSON.stringify(newCategory) });
      addToast('Category added!', 'success');
      setNewCategory({ name: '', tagline: '', description: '', image_url: '/images/dress-bridal-lehenga-1.jpg', is_bridal: false });
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const deleteCategory = async (id, name) => {
    try {
      await apiRequest(`/admin/categories/${id}`, { method: 'DELETE' });
      addToast(`Deleted category "${name}"`, 'info');
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const updateBooking = async (id, patch) => {
    try {
      await apiRequest(`/admin/bookings/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      addToast('Booking updated', 'success');
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const saveReturnInspection = async (id) => {
    const draft = returnDrafts[id];
    if (!draft) return;
    try {
      await apiRequest(`/admin/returns/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      addToast(`Return inspection saved (${draft.status})`, 'success');
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const createCoupon = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/coupons', { method: 'POST', body: JSON.stringify(newCoupon) });
      addToast('Coupon created!', 'success');
      setNewCoupon({ code: '', title: '', discount_type: 'PERCENT', discount_value: 15, max_discount: 5000, min_order: 5000, valid_until: '2026-12-31' });
      loadAdmin();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const toggleCoupon = async (id) => {
    await apiRequest(`/admin/coupons/${id}`, { method: 'PATCH', body: JSON.stringify({}) });
    loadAdmin();
  };

  const deleteCoupon = async (id) => {
    await apiRequest(`/admin/coupons/${id}`, { method: 'DELETE' });
    addToast('Coupon deleted', 'info');
    loadAdmin();
  };

  const toggleZonePartner = async (z) => {
    await apiRequest(`/admin/delivery-zones/${z.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ partner_available: !z.partner_available }),
    });
    addToast(`Updated express rider status for PIN ${z.pincode}`, 'success');
    loadAdmin();
  };

  const replyTicket = async (id, replyText) => {
    await apiRequest(`/admin/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'RESOLVED', admin_reply: replyText }) });
    addToast('Support ticket resolved', 'success');
    loadAdmin();
  };

  const filteredDresses = (overview?.dresses || []).filter((d) => {
    const matchesCat = invCat === 'all' || d.category_slug === invCat;
    const matchesGender = invGender === 'all' || (d.gender || 'women') === invGender;
    const q = invSearch.trim().toLowerCase();
    const matchesSearch = !q || d.name.toLowerCase().includes(q) || d.designer.toLowerCase().includes(q);
    return matchesCat && matchesGender && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DBD0] pb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">
            <ShieldCheck className="w-4 h-4 text-[#6B1D2F]" /> Noor &amp; Zari Operations Control
          </span>
          <h1 className="font-display text-4xl font-semibold mt-1">Atelier Admin Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: 'analytics', label: 'Analytics', icon: TrendingUp },
            { id: 'inventory', label: 'Outfits & Rates', icon: IndianRupee },
            { id: 'categories', label: 'Categories', icon: Layers },
            { id: 'bookings', label: 'Bookings & Zones', icon: Package },
            { id: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
            { id: 'coupons', label: 'Coupons', icon: Tag },
            { id: 'tickets', label: 'Support & Reviews', icon: MessageSquare },
            { id: 'customers', label: 'Customers', icon: Users },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-full font-semibold inline-flex items-center gap-1.5 ${
                tab === t.id ? 'bg-[#6B1D2F] text-white' : 'bg-[#FFFDF9] border border-[#E5DBD0] hover:border-[#C69C5E]'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      {overview?.storageInfo && !overview.storageInfo.persistent && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Running in ephemeral SQLite mode (<code>{overview.storageInfo.mode}</code>). To keep newly added outfits, rate changes, and orders permanently for <strong>$0/month</strong>, connect a free Turso database by setting <code>TURSO_DATABASE_URL</code> and <code>TURSO_AUTH_TOKEN</code> in your deployment environment.
          </span>
        </div>
      )}

      {loading && !overview && (
        <div className="h-64 rounded-3xl bg-[#F2ECE4] animate-pulse" />
      )}

      {/* 1. ANALYTICS */}
      {tab === 'analytics' && analytics && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#6B1D2F] text-white p-5">
              <p className="text-xs text-[#E9C6CA]">Total Rental Revenue</p>
              <p className="font-display text-3xl font-semibold mt-1">{formatINR(analytics.kpis.rental_revenue)}</p>
            </div>
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5">
              <p className="text-xs text-[#6C5D60]">Total Bookings</p>
              <p className="font-display text-3xl font-semibold mt-1">{analytics.kpis.total_bookings}</p>
            </div>
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5">
              <p className="text-xs text-[#6C5D60]">Active Rentals</p>
              <p className="font-display text-3xl font-semibold mt-1">{analytics.kpis.active_rentals}</p>
            </div>
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5">
              <p className="text-xs text-[#6C5D60]">Customers / Open Tickets</p>
              <p className="font-display text-3xl font-semibold mt-1">{analytics.kpis.total_customers} / {analytics.kpis.open_tickets}</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3">
              <h2 className="font-display text-2xl font-semibold">Popular Designer Outfits</h2>
              {analytics.popularDresses.map((d) => (
                <div key={d.id} className="flex justify-between items-center text-xs p-3 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0]">
                  <div>
                    <p className="font-semibold text-sm">{d.name}</p>
                    <p className="text-[#6C5D60]">{d.designer} • {formatINR(d.rental_price_3day)} / 3d • {d.rating_avg}★</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#6B1D2F]">{d.booking_count} bookings</p>
                    <p className="text-[#6C5D60]">{formatINR(d.earned)} earned</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3">
              <h2 className="font-display text-2xl font-semibold">Monthly Booking Performance</h2>
              {analytics.monthlyBookings.map((m) => (
                <div key={m.month} className="flex justify-between items-center text-xs p-3 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0]">
                  <span className="font-semibold">{m.month}</span>
                  <span>{m.bookings} booking(s)</span>
                  <span className="font-bold text-[#6B1D2F]">{formatINR(m.revenue)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. OUTFITS, INVENTORY & RATE CONTROL */}
      {tab === 'inventory' && overview && (
        <div className="grid lg:grid-cols-12 gap-8">
          {/* Left: Full Add New Outfit Form */}
          <form onSubmit={createDress} className="lg:col-span-5 rounded-2xl bg-[#FFFDF9] border border-[#C69C5E]/60 p-6 space-y-4 text-xs h-fit">
            <h2 className="font-display text-2xl font-semibold flex items-center gap-1.5 text-[#6B1D2F]">
              <Plus className="w-5 h-5" /> Add New Designer Outfit
            </h2>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="font-semibold text-[#6C5D60]">
                Outfit Name *
                <input required placeholder="e.g. Zari Crimson Bridal Lehenga" value={newDress.name} onChange={(e) => setNewDress({ ...newDress, name: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
              <label className="font-semibold text-[#6C5D60]">
                Designer Label *
                <input required placeholder="e.g. Sabyasachi Edit" value={newDress.designer} onChange={(e) => setNewDress({ ...newDress, designer: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
              <label className="font-semibold text-[#6C5D60]">
                Category
                <select
                  value={newDress.category_slug}
                  onChange={(e) => {
                    const slug = e.target.value;
                    setNewDress({ ...newDress, category_slug: slug, gender: slug === 'mens-wedding-wear' ? 'men' : 'women' });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
                >
                  {overview.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              </label>
              <label className="font-semibold text-[#6C5D60]">
                For (Women / Men)
                <select value={newDress.gender} onChange={(e) => setNewDress({ ...newDress, gender: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]">
                  <option value="women">Women</option>
                  <option value="men">Men</option>
                  <option value="unisex">Unisex</option>
                </select>
              </label>
              <label className="font-semibold text-[#6C5D60] sm:col-span-2">
                Occasion
                <input placeholder="Wedding Ceremony" value={newDress.occasion} onChange={(e) => setNewDress({ ...newDress, occasion: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
            </div>

            {/* Pricing & Rates */}
            <div className="p-3.5 rounded-2xl bg-[#F2ECE4] border border-[#E5DBD0] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#23191B] uppercase tracking-wider text-[11px]">Rental Rates &amp; Deposit (₹)</span>
                <button
                  type="button"
                  onClick={() => {
                    const r3 = Number(newDress.rental_price_3day || 0);
                    setNewDress((p) => ({
                      ...p,
                      rental_price_5day: Math.round(r3 * 1.3),
                      rental_price_7day: Math.round(r3 * 1.6),
                    }));
                  }}
                  className="text-[11px] font-semibold text-[#6B1D2F] underline"
                >
                  Auto-calc 5d/7d from 3d
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <label className="text-[11px] text-[#6C5D60]">
                  3-Day Rent *
                  <input type="number" min="1" required value={newDress.rental_price_3day} onChange={(e) => setNewDress({ ...newDress, rental_price_3day: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#6B1D2F]" />
                </label>
                <label className="text-[11px] text-[#6C5D60]">
                  5-Day Rent
                  <input type="number" min="1" value={newDress.rental_price_5day} onChange={(e) => setNewDress({ ...newDress, rental_price_5day: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2.5 py-1.5 text-sm font-semibold" />
                </label>
                <label className="text-[11px] text-[#6C5D60]">
                  7-Day Rent
                  <input type="number" min="1" value={newDress.rental_price_7day} onChange={(e) => setNewDress({ ...newDress, rental_price_7day: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2.5 py-1.5 text-sm font-semibold" />
                </label>
                <label className="text-[11px] text-[#6C5D60]">
                  Deposit ₹
                  <input type="number" min="0" value={newDress.security_deposit} onChange={(e) => setNewDress({ ...newDress, security_deposit: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2.5 py-1.5 text-sm font-semibold" />
                </label>
                <label className="text-[11px] text-[#6C5D60] col-span-2 sm:col-span-2">
                  Original Retail MRP ₹
                  <input type="number" min="0" value={newDress.original_price} onChange={(e) => setNewDress({ ...newDress, original_price: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2.5 py-1.5 text-sm" />
                </label>
              </div>
            </div>

            {/* Sizes & Stock */}
            <div className="space-y-2">
              <span className="font-semibold text-[#6C5D60] block">Available Sizes &amp; Piece Stock</span>
              <div className="grid grid-cols-3 gap-2">
                {ALL_SIZES.map((sz) => {
                  const enabled = newDress.sizes.includes(sz);
                  return (
                    <div key={sz} className={`p-2 rounded-xl border flex items-center justify-between gap-1 ${enabled ? 'border-[#6B1D2F] bg-[#6B1D2F]/5' : 'border-[#E5DBD0] bg-[#FAF8F4]'}`}>
                      <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => {
                            const nextSizes = e.target.checked
                              ? [...newDress.sizes, sz]
                              : newDress.sizes.filter((x) => x !== sz);
                            setNewDress({
                              ...newDress,
                              sizes: nextSizes,
                              size_stock: { ...newDress.size_stock, [sz]: e.target.checked ? Math.max(1, newDress.size_stock[sz] || 1) : 0 },
                            });
                          }}
                          className="accent-[#6B1D2F]"
                        />
                        {sz}
                      </label>
                      {enabled && (
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={newDress.size_stock[sz] ?? 1}
                          onChange={(e) => setNewDress({ ...newDress, size_stock: { ...newDress.size_stock, [sz]: Number(e.target.value) } })}
                          className="w-11 rounded border border-[#E5DBD0] bg-white px-1.5 py-0.5 text-center"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Fabric, Colors, Embroidery */}
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="font-semibold text-[#6C5D60]">
                Fabric
                <input value={newDress.fabric} onChange={(e) => setNewDress({ ...newDress, fabric: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
              <label className="font-semibold text-[#6C5D60]">
                Colours (comma separated)
                <input value={newDress.colorsText} onChange={(e) => setNewDress({ ...newDress, colorsText: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
            </div>
            <label className="font-semibold text-[#6C5D60] block">
              Work &amp; Embroidery Details
              <input value={newDress.embroidery} onChange={(e) => setNewDress({ ...newDress, embroidery: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
            </label>
            <label className="font-semibold text-[#6C5D60] block">
              Description
              <textarea rows={2} placeholder="Craftsmanship, dupatta details, fit notes..." value={newDress.description} onChange={(e) => setNewDress({ ...newDress, description: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] p-3 text-sm text-[#23191B]" />
            </label>

            {/* Images Upload + URL + Sample Picker */}
            <div className="space-y-2 p-3 rounded-2xl bg-[#FAF8F4] border border-[#E5DBD0]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#23191B]">Outfit Photos ({newDress.images.length})</span>
                <label className="btn-champagne px-3 py-1.5 rounded-full cursor-pointer inline-flex items-center gap-1.5 font-semibold">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingImage ? 'Uploading...' : 'Upload Image'}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e.target.files?.[0], false)} />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  placeholder="Or paste image URL (https://... or /images/...)"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  className="flex-1 rounded-full border border-[#E5DBD0] bg-white px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!imageUrlInput.trim()) return;
                    setNewDress((p) => ({ ...p, images: [...p.images, imageUrlInput.trim()] }));
                    setImageUrlInput('');
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#23191B] text-white font-semibold"
                >
                  Add
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto pt-1">
                {newDress.images.map((img, idx) => (
                  <div key={idx} className="relative w-14 h-18 shrink-0 rounded-lg overflow-hidden border border-[#C69C5E]">
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setNewDress((p) => ({ ...p, images: p.images.filter((_, i) => i !== idx) }))}
                      className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setNewDress((p) => ({ ...p, images: [...new Set([...p.images, e.target.value])] }));
                }}
                className="w-full rounded-lg border border-[#E5DBD0] bg-white px-2.5 py-1.5 text-[11px]"
              >
                <option value="">+ Quick-add from Atelier Gallery...</option>
                {SAMPLE_ATELIER_IMAGES.map((src) => <option key={src} value={src}>{src.replace('/images/', '')}</option>)}
              </select>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={newDress.is_featured} onChange={(e) => setNewDress({ ...newDress, is_featured: e.target.checked })} className="accent-[#6B1D2F]" />
                Featured
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={newDress.is_trending} onChange={(e) => setNewDress({ ...newDress, is_trending: e.target.checked })} className="accent-[#6B1D2F]" />
                Trending
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={newDress.is_bestseller} onChange={(e) => setNewDress({ ...newDress, is_bestseller: e.target.checked })} className="accent-[#6B1D2F]" />
                Bestseller
              </label>
            </div>

            <button type="submit" className="btn-burgundy w-full py-3 rounded-full font-semibold text-xs">
              Publish Outfit to Storefront
            </button>
          </form>

          {/* Right: Inventory + Inline Rate Editor + Bulk Rate Control */}
          <div className="lg:col-span-7 space-y-4">
            {/* Bulk Rate Adjuster */}
            <form onSubmit={applyBulkRates} className="rounded-2xl bg-[#F2ECE4] border border-[#C69C5E]/60 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#23191B]">
                <Percent className="w-4 h-4 text-[#6B1D2F]" />
                <span>Bulk Seasonal Rate Adjuster:</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select value={bulkCat} onChange={(e) => setBulkCat(e.target.value)} className="rounded-full border border-[#E5DBD0] bg-white px-3 py-1.5">
                  <option value="all">All Categories</option>
                  {overview.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
                <input
                  type="number"
                  value={bulkPct}
                  onChange={(e) => setBulkPct(e.target.value)}
                  className="w-20 rounded-full border border-[#E5DBD0] bg-white px-3 py-1.5 text-center font-semibold"
                  title="Percentage e.g. 10 or -15"
                />
                <span className="font-semibold">%</span>
                <button type="submit" className="btn-burgundy px-4 py-1.5 rounded-full font-semibold">
                  Apply % Change
                </button>
              </div>
            </form>

            {/* Filter Inventory */}
            <div className="flex flex-wrap gap-2 text-xs">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[#6C5D60] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  placeholder="Search outfits or designers..."
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  className="w-full rounded-full border border-[#E5DBD0] bg-[#FFFDF9] pl-9 pr-4 py-2"
                />
              </div>
              <select value={invGender} onChange={(e) => setInvGender(e.target.value)} className="rounded-full border border-[#E5DBD0] bg-[#FFFDF9] px-4 py-2">
                <option value="all">All (Women &amp; Men)</option>
                <option value="women">Women</option>
                <option value="men">Men</option>
              </select>
              <select value={invCat} onChange={(e) => setInvCat(e.target.value)} className="rounded-full border border-[#E5DBD0] bg-[#FFFDF9] px-4 py-2">
                <option value="all">All Categories ({overview.dresses.length})</option>
                {overview.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </div>

            {/* Outfits List with Direct Rate Editors */}
            <div className="space-y-3">
              {filteredDresses.map((d) => {
                const draft = rateDrafts[d.id] || {};
                const isArchived = d.is_active === 0;
                return (
                  <div key={d.id} className={`rounded-2xl bg-[#FFFDF9] border p-4 space-y-3 text-xs ${isArchived ? 'border-rose-200 opacity-70' : 'border-[#E5DBD0]'}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img src={d.images?.[0]} alt={d.name} className="w-14 h-20 object-cover object-top rounded-lg border border-[#E5DBD0]" />
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm text-[#23191B]">{d.name}</p>
                            {isArchived && <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-semibold">Archived</span>}
                          </div>
                          <p className="text-[#6C5D60]">{d.designer} • {d.category_slug} • Sizes: {d.sizes?.join(', ')}</p>
                          <p className="text-[11px] text-[#A57C40] mt-0.5">
                            Total Stock: {Object.values(d.size_stock || {}).reduce((a, b) => a + Number(b || 0), 0)} pcs
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingDress({
                            ...d,
                            colorsText: (d.colors || []).join(', '),
                            jewelleryText: (d.matching_jewellery || []).join(', '),
                          })}
                          className="px-3 py-1.5 rounded-full border border-[#C69C5E] bg-[#FAF8F4] hover:bg-[#F2ECE4] font-semibold inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#6B1D2F]" /> Edit All
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDress(d.id, d.name)}
                          className="p-2 rounded-full text-[#6B1D2F] hover:bg-rose-50"
                          title="Delete or archive outfit"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Rate Changer */}
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end pt-2 border-t border-[#EFE7DC]">
                      <label className="text-[10px] text-[#6C5D60]">
                        3-Day ₹
                        <input
                          type="number"
                          value={draft.rental_price_3day ?? d.rental_price_3day}
                          onChange={(e) => setRateDrafts({ ...rateDrafts, [d.id]: { ...draft, rental_price_3day: Number(e.target.value) } })}
                          className="mt-0.5 w-full rounded-lg border border-[#E5DBD0] bg-[#FAF8F4] px-2 py-1 text-xs font-bold text-[#6B1D2F]"
                        />
                      </label>
                      <label className="text-[10px] text-[#6C5D60]">
                        5-Day ₹
                        <input
                          type="number"
                          value={draft.rental_price_5day ?? d.rental_price_5day}
                          onChange={(e) => setRateDrafts({ ...rateDrafts, [d.id]: { ...draft, rental_price_5day: Number(e.target.value) } })}
                          className="mt-0.5 w-full rounded-lg border border-[#E5DBD0] bg-[#FAF8F4] px-2 py-1 text-xs font-semibold"
                        />
                      </label>
                      <label className="text-[10px] text-[#6C5D60]">
                        7-Day ₹
                        <input
                          type="number"
                          value={draft.rental_price_7day ?? d.rental_price_7day}
                          onChange={(e) => setRateDrafts({ ...rateDrafts, [d.id]: { ...draft, rental_price_7day: Number(e.target.value) } })}
                          className="mt-0.5 w-full rounded-lg border border-[#E5DBD0] bg-[#FAF8F4] px-2 py-1 text-xs font-semibold"
                        />
                      </label>
                      <label className="text-[10px] text-[#6C5D60]">
                        Deposit ₹
                        <input
                          type="number"
                          value={draft.security_deposit ?? d.security_deposit}
                          onChange={(e) => setRateDrafts({ ...rateDrafts, [d.id]: { ...draft, security_deposit: Number(e.target.value) } })}
                          className="mt-0.5 w-full rounded-lg border border-[#E5DBD0] bg-[#FAF8F4] px-2 py-1 text-xs font-semibold"
                        />
                      </label>
                      <label className="text-[10px] text-[#6C5D60]">
                        Retail MRP ₹
                        <input
                          type="number"
                          value={draft.original_price ?? d.original_price}
                          onChange={(e) => setRateDrafts({ ...rateDrafts, [d.id]: { ...draft, original_price: Number(e.target.value) } })}
                          className="mt-0.5 w-full rounded-lg border border-[#E5DBD0] bg-[#FAF8F4] px-2 py-1 text-xs"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={savingRateId === d.id}
                        onClick={() => saveQuickRates(d.id)}
                        className="btn-champagne py-1.5 px-3 rounded-lg font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {savingRateId === d.id ? 'Saving...' : 'Save Rate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3. CATEGORIES MANAGEMENT */}
      {tab === 'categories' && overview && (
        <div className="grid lg:grid-cols-12 gap-8">
          <form onSubmit={createCategory} className="lg:col-span-4 rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3 text-xs h-fit">
            <h2 className="font-display text-2xl font-semibold">Add Dress Category</h2>
            <input required placeholder="Category Name" value={newCategory.name} onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })} className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
            <input placeholder="Tagline (e.g. Royal Silk & Zari)" value={newCategory.tagline} onChange={(e) => setNewCategory({ ...newCategory, tagline: e.target.value })} className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
            <textarea rows={2} placeholder="Category Description" value={newCategory.description} onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })} className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] p-3 text-sm" />
            <select value={newCategory.image_url} onChange={(e) => setNewCategory({ ...newCategory, image_url: e.target.value })} className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-xs">
              {SAMPLE_ATELIER_IMAGES.map((src) => <option key={src} value={src}>{src.replace('/images/', '')}</option>)}
            </select>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={newCategory.is_bridal} onChange={(e) => setNewCategory({ ...newCategory, is_bridal: e.target.checked })} className="accent-[#6B1D2F]" />
              Include in Bridal Collection Edit
            </label>
            <button type="submit" className="btn-burgundy w-full py-2.5 rounded-full font-semibold">Add Category</button>
          </form>

          <div className="lg:col-span-8 grid sm:grid-cols-2 gap-3 h-fit">
            {overview.categories.map((c) => (
              <div key={c.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-4 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <img src={c.image_url} alt={c.name} className="w-12 h-16 object-cover rounded-lg" />
                  <div>
                    <p className="font-bold text-sm">{c.name}</p>
                    <p className="text-[#A57C40]">{c.tagline}</p>
                    <p className="text-[11px] text-[#6C5D60]">{c.is_bridal ? 'Bridal Edit' : 'Wedding / Occasion'}</p>
                  </div>
                </div>
                <button onClick={() => deleteCategory(c.id, c.name)} className="p-2 rounded-full text-[#6B1D2F] hover:bg-rose-50">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. BOOKINGS & DELIVERY ZONES */}
      {tab === 'bookings' && overview && (
        <div className="space-y-8">
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold">Bookings &amp; Dispatch Queue ({overview.bookings.length})</h2>
            {overview.bookings.map((b) => (
              <div key={b.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-sm">{b.booking_code} — {b.customer_name} ({b.customer_email})</p>
                    <p className="text-[#6C5D60]">{b.items?.[0]?.dress_name} • {b.delivery_type} • Total {formatINR(b.total_payable)}</p>
                  </div>
                  <select
                    value={b.status}
                    onChange={(e) => updateBooking(b.id, { status: e.target.value })}
                    className="rounded-full border border-[#C69C5E] bg-[#FAF8F4] px-4 py-2 font-semibold"
                  >
                    {['CONFIRMED_SANDBOX', 'CONFIRMED', 'PENDING_PAYMENT', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'IN_USE', 'RETURN_SCHEDULED', 'RETURNED', 'COMPLETED', 'CANCELLED'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-2 items-center">
                  <input
                    defaultValue={b.delivery_partner_note || ''}
                    placeholder="Courier / Tailor note..."
                    onBlur={(e) => {
                      if (e.target.value !== (b.delivery_partner_note || '')) {
                        updateBooking(b.id, { delivery_partner_note: e.target.value });
                      }
                    }}
                    className="flex-1 min-w-[220px] rounded-full border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-1.5"
                  />
                  <span className="text-[11px] text-[#6C5D60]">ETA: {b.delivery_eta}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 space-y-3">
            <h2 className="font-display text-2xl font-semibold">30-Minute Express Hub &amp; Rider Availability</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {overview.deliveryZones?.map((z) => (
                <div key={z.id} className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0] flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{z.pincode} — {z.city}</p>
                    <p className="text-[#6C5D60]">{z.area}</p>
                    <p className="text-[11px] text-[#A57C40]">Express: {z.express_30min_supported ? 'Supported' : 'No'}</p>
                  </div>
                  {z.express_30min_supported === 1 && (
                    <button
                      type="button"
                      onClick={() => toggleZonePartner(z)}
                      className={`px-3 py-1.5 rounded-full font-semibold ${
                        z.partner_available ? 'bg-emerald-700 text-white' : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {z.partner_available ? 'Rider Active' : 'Rider Busy'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. RETURNS & REFUNDS */}
      {tab === 'returns' && overview && (
        <div className="space-y-4">
          {overview.returns.map((r) => {
            const draft = returnDrafts[r.id] || r;
            const estRefund = Math.max(0, Number(r.security_deposit || 0) - Number(draft.late_fee || 0) - Number(draft.damage_fee || 0));
            return (
              <div key={r.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-sm">{r.booking_code} — {r.customer_name}</p>
                    <p className="text-[#6C5D60]">
                      Pickup: {r.pickup_date} ({r.return_mode}) • Deposit Held: {formatINR(r.security_deposit)} • Refund: <strong>{formatINR(estRefund)}</strong> ({r.refund_status})
                    </p>
                  </div>
                  <select
                    value={draft.status}
                    onChange={(e) => setReturnDrafts({ ...returnDrafts, [r.id]: { ...draft, status: e.target.value } })}
                    className="rounded-full border border-[#C69C5E] bg-[#FAF8F4] px-4 py-2 font-semibold"
                  >
                    {['SCHEDULED', 'COLLECTED', 'INSPECTING', 'INSPECTED_CLEAN', 'DAMAGE_NOTED', 'DEPOSIT_REFUNDED'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="grid sm:grid-cols-4 gap-2 items-end">
                  <label className="text-[11px] text-[#6C5D60]">
                    Late Fee ₹
                    <input type="number" value={draft.late_fee} onChange={(e) => setReturnDrafts({ ...returnDrafts, [r.id]: { ...draft, late_fee: Number(e.target.value) } })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-[#FAF8F4] px-2.5 py-1.5" />
                  </label>
                  <label className="text-[11px] text-[#6C5D60]">
                    Damage Fee ₹
                    <input type="number" value={draft.damage_fee} onChange={(e) => setReturnDrafts({ ...returnDrafts, [r.id]: { ...draft, damage_fee: Number(e.target.value) } })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-[#FAF8F4] px-2.5 py-1.5" />
                  </label>
                  <label className="text-[11px] text-[#6C5D60] sm:col-span-2">
                    Inspection Notes
                    <div className="flex gap-2 mt-1">
                      <input value={draft.condition_notes} onChange={(e) => setReturnDrafts({ ...returnDrafts, [r.id]: { ...draft, condition_notes: e.target.value } })} className="flex-1 rounded-lg border border-[#E5DBD0] bg-[#FAF8F4] px-2.5 py-1.5" />
                      <button type="button" onClick={() => saveReturnInspection(r.id)} className="btn-burgundy px-4 py-1.5 rounded-lg font-semibold">
                        Save Inspection
                      </button>
                    </div>
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. COUPONS */}
      {tab === 'coupons' && overview && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form onSubmit={createCoupon} className="lg:col-span-4 rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-3 text-xs h-fit">
            <h2 className="font-display text-2xl font-semibold">Create Promo Code</h2>
            <input required placeholder="Code (e.g. BRIDE25)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })} className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm uppercase" />
            <input required placeholder="Offer Title" value={newCoupon.title} onChange={(e) => setNewCoupon({ ...newCoupon, title: e.target.value })} className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={newCoupon.discount_type} onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm">
                <option value="PERCENT">Percent %</option>
                <option value="FLAT">Flat ₹</option>
              </select>
              <input type="number" placeholder="Value" value={newCoupon.discount_value} onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: Number(e.target.value) })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
              <input type="number" placeholder="Min Order ₹" value={newCoupon.min_order} onChange={(e) => setNewCoupon({ ...newCoupon, min_order: Number(e.target.value) })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
              <input type="date" value={newCoupon.valid_until} onChange={(e) => setNewCoupon({ ...newCoupon, valid_until: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="btn-burgundy w-full py-2.5 rounded-full font-semibold">Launch Coupon</button>
          </form>
          <div className="lg:col-span-8 grid sm:grid-cols-2 gap-3 h-fit">
            {overview.coupons.map((c) => (
              <div key={c.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-4 text-xs flex justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-[#6B1D2F]">{c.code} {!c.is_active && <span className="text-rose-700">(Paused)</span>}</p>
                  <p>{c.title}</p>
                  <p className="text-[#6C5D60] mt-1">Min Order: {formatINR(c.min_order)} • Valid till {c.valid_until}</p>
                </div>
                <div className="flex flex-col gap-1.5 items-end">
                  <button onClick={() => toggleCoupon(c.id)} className="px-2.5 py-1 rounded-full border border-[#C69C5E] font-semibold">
                    {c.is_active ? 'Pause' : 'Activate'}
                  </button>
                  <button onClick={() => deleteCoupon(c.id)} className="text-[#6B1D2F] hover:underline">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. SUPPORT & REVIEWS */}
      {tab === 'tickets' && overview && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-semibold">Support Tickets</h2>
            {overview.tickets.map((t) => (
              <div key={t.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-4 text-xs space-y-2">
                <div className="flex justify-between font-bold">
                  <span>{t.ticket_code} — {t.subject}</span>
                  <span className="text-[#6B1D2F]">{t.status}</span>
                </div>
                <p className="text-[#6C5D60]">{t.name} ({t.email}): {t.message}</p>
                {t.status !== 'RESOLVED' && (
                  <button
                    onClick={() => replyTicket(t.id, 'Our bridal concierge team has resolved your request and updated your booking notes.')}
                    className="btn-champagne px-3 py-1.5 rounded-full font-semibold"
                  >
                    Mark Resolved &amp; Reply
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-semibold">Customer Ratings &amp; Feedback</h2>
            {overview.reviews.map((r) => (
              <div key={r.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-4 text-xs space-y-1">
                <p className="font-bold">{r.dress_name} — {r.rating_overall}★</p>
                <p className="text-[#6C5D60]">By {r.user_name}: “{r.comment}”</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. CUSTOMERS */}
      {tab === 'customers' && overview && (
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold">Registered Customers ({overview.customers.length})</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {overview.customers.map((c) => (
              <div key={c.id} className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0]">
                <p className="font-bold text-sm">{c.name}</p>
                <p className="text-[#6C5D60]">{c.email}</p>
                <p className="text-[#A57C40] mt-1">{c.membership_tier} • {c.loyalty_points} pts</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FULL EDIT OUTFIT MODAL */}
      {editingDress && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={saveEditedDress} className="bg-[#FFFDF9] border border-[#C69C5E] rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#EFE7DC] pb-3">
              <h3 className="font-display text-2xl font-semibold">Edit Outfit &amp; Rates — {editingDress.name}</h3>
              <button type="button" onClick={() => setEditingDress(null)} className="p-2 rounded-full hover:bg-[#F2ECE4]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="font-semibold text-[#6C5D60]">
                Outfit Name
                <input required value={editingDress.name} onChange={(e) => setEditingDress({ ...editingDress, name: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
              <label className="font-semibold text-[#6C5D60]">
                Designer Label
                <input required value={editingDress.designer} onChange={(e) => setEditingDress({ ...editingDress, designer: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
              <label className="font-semibold text-[#6C5D60]">
                Category
                <select value={editingDress.category_slug} onChange={(e) => setEditingDress({ ...editingDress, category_slug: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]">
                  {overview.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              </label>
              <label className="font-semibold text-[#6C5D60]">
                For (Women / Men)
                <select value={editingDress.gender || 'women'} onChange={(e) => setEditingDress({ ...editingDress, gender: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]">
                  <option value="women">Women</option>
                  <option value="men">Men</option>
                  <option value="unisex">Unisex</option>
                </select>
              </label>
              <label className="font-semibold text-[#6C5D60] sm:col-span-2">
                Occasion
                <input value={editingDress.occasion} onChange={(e) => setEditingDress({ ...editingDress, occasion: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 rounded-2xl bg-[#F2ECE4]">
              <label className="text-[11px] font-semibold">
                3-Day ₹
                <input type="number" value={editingDress.rental_price_3day} onChange={(e) => setEditingDress({ ...editingDress, rental_price_3day: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2 py-1.5 text-sm font-bold text-[#6B1D2F]" />
              </label>
              <label className="text-[11px] font-semibold">
                5-Day ₹
                <input type="number" value={editingDress.rental_price_5day} onChange={(e) => setEditingDress({ ...editingDress, rental_price_5day: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2 py-1.5 text-sm font-semibold" />
              </label>
              <label className="text-[11px] font-semibold">
                7-Day ₹
                <input type="number" value={editingDress.rental_price_7day} onChange={(e) => setEditingDress({ ...editingDress, rental_price_7day: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2 py-1.5 text-sm font-semibold" />
              </label>
              <label className="text-[11px] font-semibold">
                Deposit ₹
                <input type="number" value={editingDress.security_deposit} onChange={(e) => setEditingDress({ ...editingDress, security_deposit: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2 py-1.5 text-sm font-semibold" />
              </label>
              <label className="text-[11px] font-semibold">
                Retail MRP ₹
                <input type="number" value={editingDress.original_price} onChange={(e) => setEditingDress({ ...editingDress, original_price: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#E5DBD0] bg-white px-2 py-1.5 text-sm" />
              </label>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {ALL_SIZES.map((sz) => {
                const enabled = (editingDress.sizes || []).includes(sz);
                return (
                  <div key={sz} className="p-2 rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] flex items-center justify-between">
                    <label className="flex items-center gap-1 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(e) => {
                          const nextSizes = e.target.checked
                            ? [...(editingDress.sizes || []), sz]
                            : (editingDress.sizes || []).filter((x) => x !== sz);
                          setEditingDress({
                            ...editingDress,
                            sizes: nextSizes,
                            size_stock: { ...(editingDress.size_stock || {}), [sz]: e.target.checked ? Math.max(1, editingDress.size_stock?.[sz] || 1) : 0 },
                          });
                        }}
                        className="accent-[#6B1D2F]"
                      />
                      {sz}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editingDress.size_stock?.[sz] ?? 0}
                      onChange={(e) => setEditingDress({ ...editingDress, size_stock: { ...(editingDress.size_stock || {}), [sz]: Number(e.target.value) } })}
                      className="w-10 rounded border border-[#E5DBD0] bg-white px-1 py-0.5 text-center"
                    />
                  </div>
                );
              })}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="font-semibold text-[#6C5D60]">
                Fabric
                <input value={editingDress.fabric} onChange={(e) => setEditingDress({ ...editingDress, fabric: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
              <label className="font-semibold text-[#6C5D60]">
                Colours (comma separated)
                <input value={editingDress.colorsText} onChange={(e) => setEditingDress({ ...editingDress, colorsText: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
              </label>
            </div>
            <label className="font-semibold text-[#6C5D60] block">
              Embroidery &amp; Work
              <input value={editingDress.embroidery} onChange={(e) => setEditingDress({ ...editingDress, embroidery: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]" />
            </label>
            <label className="font-semibold text-[#6C5D60] block">
              Description
              <textarea rows={2} value={editingDress.description} onChange={(e) => setEditingDress({ ...editingDress, description: e.target.value })} className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] p-3 text-sm text-[#23191B]" />
            </label>

            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#E5DBD0]">
              <div className="flex gap-2 overflow-x-auto">
                {(editingDress.images || []).map((img, idx) => (
                  <div key={idx} className="relative w-12 h-16 shrink-0 rounded-lg overflow-hidden border border-[#C69C5E]">
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setEditingDress({ ...editingDress, images: editingDress.images.filter((_, i) => i !== idx) })}
                      className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <label className="btn-champagne px-3 py-2 rounded-full cursor-pointer inline-flex items-center gap-1 font-semibold shrink-0">
                <Upload className="w-3.5 h-3.5" /> Add Photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e.target.files?.[0], true)} />
              </label>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(editingDress.is_featured)} onChange={(e) => setEditingDress({ ...editingDress, is_featured: e.target.checked })} className="accent-[#6B1D2F]" /> Featured
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(editingDress.is_trending)} onChange={(e) => setEditingDress({ ...editingDress, is_trending: e.target.checked })} className="accent-[#6B1D2F]" /> Trending
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(editingDress.is_bestseller)} onChange={(e) => setEditingDress({ ...editingDress, is_bestseller: e.target.checked })} className="accent-[#6B1D2F]" /> Bestseller
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={editingDress.is_active !== 0} onChange={(e) => setEditingDress({ ...editingDress, is_active: e.target.checked ? 1 : 0 })} className="accent-[#6B1D2F]" /> Active on Storefront
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setEditingDress(null)} className="px-5 py-2.5 rounded-full border border-[#E5DBD0] font-semibold">
                Cancel
              </button>
              <button type="submit" className="btn-burgundy px-6 py-2.5 rounded-full font-semibold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

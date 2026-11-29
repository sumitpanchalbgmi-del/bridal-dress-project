import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingBag, Heart, User, Menu, X, Sparkles, ShieldCheck, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const navLinks = [
  { to: '/explore', label: 'Explore' },
  { to: '/explore?gender=women', label: 'Women' },
  { to: '/explore?gender=men', label: 'Men' },
  { to: '/bridal-collection', label: 'Bridal' },
  { to: '/wedding-collection', label: 'Wedding' },
  { to: '/virtual-try-on', label: 'Virtual Fit' },
  { to: '/makeup-styling', label: 'Styling' },
  { to: '/offers', label: 'Offers' },
];

export default function Navbar() {
  const { user, wishlistIds } = useAuth();
  const { items } = useCart();
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const isLinkActive = (to) => {
    const [targetPath, targetQuery] = to.split('?');
    if (location.pathname !== targetPath) return false;
    if (targetQuery) return location.search.includes(targetQuery);
    if (targetPath === '/explore') return !location.search.includes('gender=');
    return true;
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    navigate(`/explore?search=${encodeURIComponent(searchTerm.trim())}`);
    setSearchTerm('');
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5DBD0] bg-[#FAF8F4]/95 backdrop-blur-md">
      {/* Top Announcement Bar */}
      <div className="bg-[#6B1D2F] text-[#FAF8F4] text-xs py-2 px-4 text-center tracking-wide">
        <span className="inline-flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#E9C6CA] shrink-0" />
          <span className="line-clamp-1">
            Look Like a Dream. Pay Only for the Occasion. • Use <strong className="text-[#E9C6CA]">FIRSTLUXE20</strong> for 20% off your first bridal rental
          </span>
        </span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18 py-3 gap-4">
          <Link to="/" className="flex flex-col shrink-0 group">
            <span className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#6B1D2F] leading-none">
              Noor &amp; Zari
            </span>
            <span className="text-[10px] uppercase tracking-[0.28em] text-[#A57C40] mt-1">
              Couture Rental Atelier
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#23191B]">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`transition-colors hover:text-[#6B1D2F] whitespace-nowrap ${
                  isLinkActive(link.to) ? 'text-[#6B1D2F] font-semibold underline decoration-[#C69C5E] underline-offset-8' : ''
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <form onSubmit={handleSearch} className="hidden xl:flex items-center bg-[#F2ECE4] border border-[#E5DBD0] rounded-full px-3 py-1.5 w-48 focus-within:border-[#C69C5E]">
              <Search className="w-4 h-4 text-[#6C5D60] mr-2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Lehenga, Gown..."
                className="bg-transparent text-xs outline-none w-full placeholder:text-[#6C5D60]"
              />
            </form>

            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#23191B] text-[#FAF8F4] hover:bg-[#6B1D2F] transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#C69C5E]" />
                Admin
              </Link>
            )}

            <Link
              to="/account?tab=wishlist"
              title="Wishlist"
              className="relative p-2 rounded-full hover:bg-[#F2ECE4] transition-colors text-[#23191B]"
            >
              <Heart className="w-5 h-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#B86B77] text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-semibold">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              title="My Cart"
              className="relative p-2 rounded-full hover:bg-[#F2ECE4] transition-colors text-[#23191B]"
            >
              <ShoppingBag className="w-5 h-5" />
              {items.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#6B1D2F] text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-semibold">
                  {items.length}
                </span>
              )}
            </Link>

            <Link
              to={user ? '/account' : '/auth'}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-[#C69C5E] bg-[#FFFDF9] hover:bg-[#F2ECE4] text-xs font-semibold text-[#23191B] transition-colors"
            >
              <User className="w-4 h-4 text-[#6B1D2F]" />
              <span>{user ? user.name.split(' ')[0] : 'Sign In'}</span>
            </Link>

            <button
              onClick={() => setOpen(!open)}
              className="lg:hidden p-2 rounded-lg hover:bg-[#F2ECE4]"
              aria-label="Toggle menu"
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="lg:hidden border-t border-[#E5DBD0] bg-[#FFFDF9] px-4 py-4 space-y-3">
          <form onSubmit={handleSearch} className="flex items-center bg-[#F2ECE4] border border-[#E5DBD0] rounded-full px-3 py-2">
            <Search className="w-4 h-4 text-[#6C5D60] mr-2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search designer lehengas, gowns, sarees..."
              className="bg-transparent text-sm outline-none w-full"
            />
          </form>
          <div className="grid grid-cols-2 gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className="px-3 py-2 rounded-lg text-sm font-medium bg-[#FAF8F4] hover:bg-[#F2ECE4]"
              >
                {link.label}
              </Link>
            ))}
            <Link to="/bookings" onClick={() => setOpen(false)} className="px-3 py-2 rounded-lg text-sm font-medium bg-[#FAF8F4]">
              My Bookings
            </Link>
            <Link to="/return-pickup" onClick={() => setOpen(false)} className="px-3 py-2 rounded-lg text-sm font-medium bg-[#FAF8F4]">
              Return &amp; Pickup
            </Link>
          </div>
          <div className="pt-2 border-t border-[#E5DBD0] flex items-center justify-between">
            <Link to={user ? '/account' : '/auth'} onClick={() => setOpen(false)} className="btn-burgundy px-4 py-2 rounded-full text-xs font-semibold">
              {user ? `Account (${user.name.split(' ')[0]})` : 'Sign In / Register'}
            </Link>
            {user?.role === 'admin' && (
              <Link to="/admin" onClick={() => setOpen(false)} className="px-4 py-2 rounded-full bg-[#23191B] text-white text-xs font-semibold">
                Admin Dashboard
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

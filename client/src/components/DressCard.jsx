import { Link } from 'react-router-dom';
import { Heart, Star, Sparkles, GitCompareArrows } from 'lucide-react';
import { assetUrl, formatINR } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

export default function DressCard({ dress }) {
  const { wishlistIds, toggleWishlist } = useAuth();
  const { compareIds, toggleCompare } = useCart();
  const { addToast } = useToast();

  const isWishlisted = wishlistIds.includes(dress.id);
  const isCompared = compareIds.includes(dress.id);
  const savingsPercent = Math.round(((dress.original_price - dress.rental_price_3day) / dress.original_price) * 100);

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const saved = await toggleWishlist(dress.id);
      addToast(saved ? `Saved ${dress.name} to wishlist` : 'Removed from wishlist', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleCompare = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCompare(dress);
    addToast(isCompared ? 'Removed from comparison' : 'Added to dress comparison', 'info');
  };

  return (
    <div className="luxury-card rounded-2xl overflow-hidden flex flex-col group">
      <Link to={`/dress/${dress.slug}`} className="relative aspect-[3/4] overflow-hidden bg-[#F2ECE4]">
        <img
          src={assetUrl(dress.images?.[0])}
          alt={dress.name}
          loading="lazy"
          className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {dress.is_bestseller ? (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#6B1D2F] text-[#FAF8F4]">
              Bestseller
            </span>
          ) : dress.is_trending ? (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#23191B]/85 text-[#E9C6CA]">
              Trending
            </span>
          ) : null}
          <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#FFFDF9]/90 text-[#6B1D2F] border border-[#C69C5E]/40">
            Save {savingsPercent}%
          </span>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#FFFDF9]/90 text-[#23191B] border border-[#E5DBD0]">
            {dress.gender === 'men' ? 'Men' : dress.gender === 'unisex' ? 'Unisex' : 'Women'}
          </span>
        </div>

        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <button
            onClick={handleWishlist}
            title="Save to Wishlist"
            className={`p-2 rounded-full backdrop-blur-md transition-colors ${
              isWishlisted ? 'bg-[#6B1D2F] text-white' : 'bg-[#FFFDF9]/90 text-[#23191B] hover:bg-[#E9C6CA]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
          <button
            onClick={handleCompare}
            title="Compare Dress"
            className={`p-2 rounded-full backdrop-blur-md transition-colors ${
              isCompared ? 'bg-[#C69C5E] text-[#23191B]' : 'bg-[#FFFDF9]/90 text-[#23191B] hover:bg-[#F2ECE4]'
            }`}
          >
            <GitCompareArrows className="w-4 h-4" />
          </button>
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] bg-[#23191B]/75 backdrop-blur-md text-[#FAF8F4] px-3 py-1.5 rounded-full">
          <span className="truncate">{dress.occasion}</span>
          <span className="inline-flex items-center gap-1 shrink-0 text-[#E9C6CA] font-semibold">
            <Star className="w-3 h-3 fill-current" />
            {dress.rating_avg} ({dress.review_count})
          </span>
        </div>
      </Link>

      <div className="p-3 sm:p-5 flex-1 flex flex-col justify-between gap-2 sm:gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#A57C40] font-semibold">{dress.designer}</p>
          <Link to={`/dress/${dress.slug}`}>
            <h3 className="font-display text-base sm:text-xl font-semibold text-[#23191B] leading-snug mt-1 group-hover:text-[#6B1D2F] transition-colors line-clamp-2">
              {dress.name}
            </h3>
          </Link>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#EFE7DC]">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-base sm:text-lg font-bold text-[#6B1D2F]">{formatINR(dress.rental_price_3day)}</span>
              <span className="text-xs text-[#6C5D60]"> / 3 days</span>
            </div>
            <span className="text-xs text-[#6C5D60] line-through hidden sm:block">MRP {formatINR(dress.original_price)}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-[#6C5D60]">
            <span className="truncate">Sizes: {dress.sizes?.join(', ')}</span>
            <Link
              to={`/dress/${dress.slug}`}
              className="inline-flex items-center gap-1 font-semibold text-[#6B1D2F] hover:underline shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C69C5E]" />
              <span className="hidden sm:inline">Book / </span>Fit
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

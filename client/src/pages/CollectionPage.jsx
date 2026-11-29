import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { apiRequest } from '../services/api';
import DressCard from '../components/DressCard';

export default function CollectionPage({ mode = 'bridal' }) {
  const isBridal = mode === 'bridal';
  const [dresses, setDresses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCat, setActiveCat] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setActiveCat('all');
    Promise.all([
      apiRequest('/dresses/categories'),
      apiRequest(isBridal ? '/dresses?bridalOnly=true' : '/dresses'),
    ])
      .then(([catRes, dressRes]) => {
        const filteredCats = (catRes.categories || []).filter((c) => (isBridal ? c.is_bridal === 1 : c.is_bridal === 0));
        setCategories(filteredCats);
        const allDresses = dressRes.dresses || [];
        if (isBridal) {
          setDresses(allDresses);
        } else {
          const nonBridalSlugs = new Set(filteredCats.map((c) => c.slug));
          setDresses(allDresses.filter((d) => nonBridalSlugs.has(d.category_slug)));
        }
      })
      .finally(() => setLoading(false));
  }, [isBridal]);

  const displayed = activeCat === 'all' ? dresses : dresses.filter((d) => d.category_slug === activeCat);

  return (
    <div className="space-y-12 pb-10">
      <section className="bg-[#6B1D2F] text-[#FAF8F4] py-16 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.25em] text-[#E9C6CA]">
              <Sparkles className="w-3.5 h-3.5 text-[#C69C5E]" />
              {isBridal ? 'Royal Bridal Edit' : 'Festivities & Trousseau Edit'}
            </span>
            <h1 className="font-display text-4xl sm:text-6xl font-semibold">
              {isBridal ? 'The Bridal Couture Collection' : 'The Wedding & Celebration Collection'}
            </h1>
            <p className="text-sm sm:text-base text-[#E5DBD0]/85 leading-relaxed">
              {isBridal
                ? 'Heirloom zardozi bridal lehengas, cathedral ivory wedding gowns, and velvet reception silhouettes—custom-fitted to your measurements.'
                : 'Vibrant Haldi, Mehndi, Sangeet, Engagement, Designer Saree, Indo-Western, and Groom Sherwani ensembles for every ceremony.'}
            </p>
          </div>
          <Link to="/virtual-try-on" className="btn-champagne px-6 py-3 rounded-full text-xs font-semibold shrink-0 self-start">
            Launch Virtual Fit Check
          </Link>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveCat('all')}
            className={`px-4 py-2 rounded-full text-xs font-semibold border ${
              activeCat === 'all' ? 'bg-[#6B1D2F] text-white border-[#6B1D2F]' : 'bg-[#FFFDF9] border-[#E5DBD0]'
            }`}
          >
            All {isBridal ? 'Bridal' : 'Wedding'} Outfits
          </button>
          {categories.map((c) => (
            <button
              key={c.slug}
              onClick={() => setActiveCat(c.slug)}
              className={`px-4 py-2 rounded-full text-xs font-semibold border ${
                activeCat === c.slug ? 'bg-[#6B1D2F] text-white border-[#6B1D2F]' : 'bg-[#FFFDF9] border-[#E5DBD0]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-96 rounded-2xl bg-[#F2ECE4] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {displayed.map((d) => (
              <DressCard key={d.id} dress={d} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

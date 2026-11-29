import { useEffect, useState } from 'react';
import { GitCompareArrows, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { apiRequest, formatINR } from '../services/api';

export default function CompareBar() {
  const { compareIds, clearCompare } = useCart();
  const [open, setOpen] = useState(false);
  const [dresses, setDresses] = useState([]);

  useEffect(() => {
    if (!open || compareIds.length === 0) return;
    apiRequest('/dresses')
      .then((res) => setDresses(res.dresses.filter((d) => compareIds.includes(d.id))))
      .catch(() => {});
  }, [open, compareIds]);

  if (compareIds.length === 0) return null;

  return (
    <>
      <div className="fixed bottom-5 right-5 z-30 bg-[#23191B] text-[#FAF8F4] border border-[#C69C5E] rounded-full px-4 py-2.5 shadow-xl flex items-center gap-3 text-xs">
        <GitCompareArrows className="w-4 h-4 text-[#C69C5E]" />
        <span>{compareIds.length} outfit(s) selected</span>
        <button onClick={() => setOpen(true)} className="btn-champagne px-3 py-1 rounded-full font-semibold">
          Compare
        </button>
        <button onClick={clearCompare} className="opacity-70 hover:opacity-100">
          <X className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF9] border border-[#C69C5E] rounded-3xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#EFE7DC]">
              <h3 className="font-display text-2xl font-semibold">Side-by-Side Couture Comparison</h3>
              <button onClick={() => setOpen(false)} className="p-2 rounded-full hover:bg-[#F2ECE4]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5">
              {dresses.map((d) => (
                <div key={d.id} className="border border-[#E5DBD0] rounded-2xl p-4 bg-[#FAF8F4] space-y-2.5 text-xs">
                  <img src={d.images?.[0]} alt={d.name} className="w-full h-56 object-cover object-top rounded-xl" />
                  <p className="uppercase tracking-wider text-[10px] text-[#A57C40] font-semibold">{d.designer}</p>
                  <h4 className="font-display text-lg font-semibold text-[#23191B]">{d.name}</h4>
                  <p><strong>3-Day Rent:</strong> {formatINR(d.rental_price_3day)}</p>
                  <p><strong>Retail MRP:</strong> {formatINR(d.original_price)}</p>
                  <p><strong>Deposit:</strong> {formatINR(d.security_deposit)}</p>
                  <p><strong>Fabric:</strong> {d.fabric}</p>
                  <p><strong>Work:</strong> {d.embroidery}</p>
                  <p><strong>Sizes:</strong> {d.sizes.join(', ')}</p>
                  <Link
                    to={`/dress/${d.slug}`}
                    onClick={() => setOpen(false)}
                    className="btn-burgundy block text-center py-2 rounded-full font-semibold mt-2"
                  >
                    View &amp; Book
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

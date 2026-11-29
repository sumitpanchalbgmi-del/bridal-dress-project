import { Sparkles, Check } from 'lucide-react';
import { formatINR } from '../services/api';

export const STYLING_ADDONS = [
  { id: 'bridal_mua', name: 'Bridal HD Airbrush Makeup Booking', desc: 'Senior celebrity MUA at your venue or hotel suite', price: 12000 },
  { id: 'party_mua', name: 'Party / Bridesmaid Soft-Glam Makeup', desc: 'Luminous dew finish + lash styling', price: 4500 },
  { id: 'hairstyle', name: 'Couture Bridal Hairstyle & Floral Bun', desc: 'Jadai, soft waves, or structured bridal bun', price: 2500 },
  { id: 'jewellery', name: 'Kundan Polki Heritage Jewellery Rental', desc: 'Choker, earrings, maang tikka & haathphool set', price: 3000 },
  { id: 'accessories', name: 'Matching Embroidered Potli & Kaleere', desc: 'Curated colour-matched bridal accessories', price: 1200 },
  { id: 'dupatta', name: 'Double Dupatta Pre-Pleating & Draping', desc: 'Pre-pinned veil & shoulder drape setup', price: 1500 },
  { id: 'stylist', name: '1-on-1 Virtual Master Stylist Consultation', desc: '30-min video styling & colour-palette session', price: 999 },
];

export default function CompleteYourLook({ selected = [], onChange }) {
  const toggle = (addon) => {
    const exists = selected.some((s) => s.id === addon.id);
    if (exists) {
      onChange(selected.filter((s) => s.id !== addon.id));
    } else {
      onChange([...selected, addon]);
    }
  };

  return (
    <div className="rounded-2xl border border-[#E5DBD0] bg-[#FFFDF9] p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <span className="text-[11px] uppercase tracking-[0.2em] text-[#A57C40] font-semibold inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> Complete Your Look
          </span>
          <h4 className="font-display text-xl font-semibold text-[#23191B]">Makeup, Jewellery &amp; Styling Add-Ons</h4>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {STYLING_ADDONS.map((addon) => {
          const active = selected.some((s) => s.id === addon.id);
          return (
            <button
              key={addon.id}
              type="button"
              onClick={() => toggle(addon)}
              className={`text-left p-3 rounded-xl border transition-all flex items-start justify-between gap-2 ${
                active ? 'border-[#6B1D2F] bg-[#6B1D2F]/5' : 'border-[#EAE0D5] hover:border-[#C69C5E]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#23191B]">{addon.name}</p>
                <p className="text-[11px] text-[#6C5D60] mt-0.5">{addon.desc}</p>
                <p className="text-xs font-bold text-[#6B1D2F] mt-1">+{formatINR(addon.price)}</p>
              </div>
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                  active ? 'bg-[#6B1D2F] border-[#6B1D2F] text-white' : 'border-[#C69C5E]'
                }`}
              >
                {active && <Check className="w-3 h-3" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

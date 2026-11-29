import { Link } from 'react-router-dom';
import { Sparkles, Ruler, Truck, RotateCcw, ShieldCheck, ArrowRight } from 'lucide-react';

export default function HowItWorksPage() {
  const steps = [
    {
      num: '01',
      icon: Sparkles,
      title: 'Browse & Reserve Your Dates',
      desc: 'Explore 11 wedding & bridal categories. Select your 3-day, 5-day, or 7-day rental window and check real-time size availability—our system locks dates automatically so no double-booking ever happens.',
    },
    {
      num: '02',
      icon: Ruler,
      title: 'Smart Fit & Custom Tailoring',
      desc: 'Use our Smart Size Check to enter Bust, Waist, Hip, Shoulder & Height measurements. Our master tailors perform complimentary reversible margin adjustments up to 1.5 inches.',
    },
    {
      num: '03',
      icon: Truck,
      title: 'Sanitized Delivery or Express Hub Dispatch',
      desc: 'Receive your steam-pressed couture outfit in a breathable luxury garment bag 1 day prior—or in 30 minutes within eligible Delhi NCR, Mumbai & Bengaluru hub zones.',
    },
    {
      num: '04',
      icon: RotateCcw,
      title: 'Wear, Celebrate & Stress-Free Return',
      desc: 'Skip the dry cleaning completely. Schedule doorstep pickup or drop off at any collection centre. Your refundable security deposit is released within 24–48 hours after quality inspection.',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">The Couture Rental Promise</p>
        <h1 className="font-display text-4xl sm:text-6xl font-semibold text-[#23191B]">How Noor &amp; Zari Works</h1>
        <p className="text-sm sm:text-base text-[#6C5D60]">
          Look Like a Dream. Pay Only for the Occasion. Wear ₹3L+ designer ensembles at a fraction of the purchase price.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {steps.map((s) => (
          <div key={s.num} className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-7 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-4xl font-semibold text-[#C69C5E]">{s.num}</span>
              <s.icon className="w-6 h-6 text-[#6B1D2F]" />
            </div>
            <h2 className="font-display text-2xl font-semibold">{s.title}</h2>
            <p className="text-sm text-[#6C5D60] leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-[#6B1D2F] text-[#FAF8F4] p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-[#E9C6CA]">
            <ShieldCheck className="w-4 h-4" /> Hygiene &amp; Protection Guarantee
          </div>
          <h3 className="font-display text-3xl font-semibold">Every garment undergoes 12-point French dry-cleaning &amp; UV steam sterilization.</h3>
        </div>
        <Link to="/explore" className="btn-champagne px-7 py-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 shrink-0">
          Explore Dresses <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}

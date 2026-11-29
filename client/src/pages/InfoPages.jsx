import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Tag, Ticket, PhoneCall, Check, ChevronDown } from 'lucide-react';
import { apiRequest, formatINR } from '../services/api';
import { STYLING_ADDONS } from '../components/CompleteYourLook';
import { useToast } from '../context/ToastContext';

export function MakeupStylingPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="grid lg:grid-cols-12 gap-8 items-center rounded-3xl bg-[#F2ECE4] border border-[#C69C5E]/50 p-8 sm:p-12">
        <div className="lg:col-span-7 space-y-4">
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.25em] text-[#6B1D2F] font-semibold">
            <Sparkles className="w-4 h-4 text-[#C69C5E]" /> Complete Your Look
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#23191B]">
            Bridal Makeup, Heritage Jewellery &amp; Stylist Services
          </h1>
          <p className="text-sm text-[#6C5D60] leading-relaxed">
            Seamless one-click add-ons while booking any outfit: celebrity HD airbrush makeup, floral bun hairstyling, Jadau Kundan &amp; Polki jewellery rentals, pre-pleated dupatta draping, and 1-on-1 master stylist sessions.
          </p>
          <Link to="/explore" className="btn-burgundy inline-block px-6 py-3 rounded-full text-xs font-semibold">
            Select a Dress &amp; Add Styling →
          </Link>
        </div>
        <div className="lg:col-span-5">
          <img src="/images/makeup-bridal.jpg" alt="Bridal Makeup and Kundan Jewellery" className="w-full rounded-2xl border border-[#C69C5E]/40 object-cover" />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {STYLING_ADDONS.map((addon) => (
          <div key={addon.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 flex flex-col justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#23191B]">{addon.name}</h3>
              <p className="text-sm text-[#6C5D60] mt-2">{addon.desc}</p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[#EFE7DC]">
              <span className="text-lg font-bold text-[#6B1D2F]">{formatINR(addon.price)}</span>
              <Link to="/explore" className="text-xs font-semibold text-[#A57C40] hover:underline">
                Add During Dress Booking →
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OffersCouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const { addToast } = useToast();

  useEffect(() => {
    apiRequest('/coupons').then((r) => setCoupons(r.coupons || [])).catch(() => {});
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Savings &amp; Membership Rewards</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold">Offers, Promo Codes &amp; Loyalty Perks</h1>
        <p className="text-sm text-[#6C5D60]">Apply any promo code during checkout for instant automatic savings.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {coupons.map((c) => (
          <div key={c.id} className="rounded-3xl bg-[#FFFDF9] border border-[#C69C5E]/60 p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-[#E9C6CA]/40 text-[#6B1D2F]">
                <Tag className="w-3.5 h-3.5" /> {c.tag.replace('_', ' ')}
              </span>
              <h2 className="font-display text-2xl font-semibold">{c.title}</h2>
              <p className="text-sm text-[#6C5D60]">{c.description}</p>
              <p className="text-xs text-[#6C5D60]">Min. rental order: {formatINR(c.min_order)} • Valid until {c.valid_until}</p>
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-[#EFE7DC]">
              <code className="px-4 py-2 rounded-xl bg-[#F2ECE4] font-bold text-[#6B1D2F] tracking-widest">{c.code}</code>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(c.code);
                  addToast(`Copied ${c.code} to clipboard!`, 'success');
                }}
                className="btn-burgundy px-5 py-2 rounded-full text-xs font-semibold"
              >
                Copy Code
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Our Story</p>
      <h1 className="font-display text-4xl sm:text-6xl font-semibold">Redefining Indian Bridal Luxury Through Circular Couture</h1>
      <p className="text-base text-[#6C5D60] leading-relaxed">
        Founded to end the era of ₹3-lakh wedding lehengas sitting untouched in closets after a single evening, Noor &amp; Zari partners with heritage ateliers and contemporary Indian designers to make authentic couture accessible across Delhi NCR, Mumbai, Bengaluru, Jaipur, and pan-India.
      </p>
      <div className="grid sm:grid-cols-3 gap-5 pt-4">
        {[
          { stat: '88% Avg Savings', desc: 'Wear ₹2.5L–₹4.5L couture starting at ₹5,499.' },
          { stat: '12-Point Care', desc: 'French dry-cleaning, UV sterilization & master tailoring.' },
          { stat: 'Zero Double-Book', desc: 'Real-time atomic calendar reservations per size.' },
        ].map((item) => (
          <div key={item.stat} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-6">
            <h3 className="font-display text-2xl font-semibold text-[#6B1D2F]">{item.stat}</h3>
            <p className="text-xs text-[#6C5D60] mt-2">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  const { addToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', category: 'Booking Assistance', subject: '', message: '' });
  const [ticket, setTicket] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const submitTicket = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest('/support/tickets', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setTicket(res.ticket);
      addToast(`Support ticket ${res.ticket.ticket_code} created!`, 'success');
      setForm({ name: '', email: '', category: 'Booking Assistance', subject: '', message: '' });
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-6">
        <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Bridal Concierge</p>
        <h1 className="font-display text-4xl font-semibold">Contact &amp; Support Desk</h1>
        <p className="text-sm text-[#6C5D60] leading-relaxed">
          Need sizing guidance, delivery assistance, return pickup help, or a custom trousseau quote? Reach us on WhatsApp or generate an instant support ticket.
        </p>
        <a
          href="https://wa.me/919811000100?text=Hi%20Noor%20%26%20Zari%20Concierge"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
        >
          <PhoneCall className="w-4 h-4" /> Chat on WhatsApp Concierge
        </a>
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-2 text-xs text-[#6C5D60]">
          <p><strong className="text-[#23191B]">South Delhi Flagship:</strong> D-18 Defence Colony, New Delhi 110024</p>
          <p><strong className="text-[#23191B]">Mumbai Salon:</strong> 14th Road, Bandra West, Mumbai 400050</p>
          <p><strong className="text-[#23191B]">Bengaluru Atelier:</strong> 42 Lavelle Road, Bengaluru 560001</p>
        </div>
      </div>

      <div className="lg:col-span-7">
        <form onSubmit={submitTicket} className="rounded-3xl bg-[#FFFDF9] border border-[#E5DBD0] p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
            <Ticket className="w-5 h-5 text-[#6B1D2F]" /> Generate Support Ticket
          </h2>
          {ticket && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>Ticket <strong>{ticket.ticket_code}</strong> logged under <strong>{ticket.category}</strong>. Our stylist team will reply shortly.</span>
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm" />
            <input required type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm" />
          </div>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm">
            <option>Booking Assistance</option>
            <option>Size &amp; Fitting Assistance</option>
            <option>Delivery Assistance</option>
            <option>Return &amp; Refund Assistance</option>
            <option>Makeup &amp; Styling</option>
          </select>
          <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm" />
          <textarea required rows={4} placeholder="How can our bridal concierge assist you?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] p-3.5 text-sm" />
          <button type="submit" disabled={submitting} className="btn-burgundy px-6 py-3 rounded-full text-xs font-semibold">
            {submitting ? 'Creating Ticket...' : 'Submit Support Ticket'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function FaqPage() {
  const [faqs, setFaqs] = useState([]);
  const [openIdx, setOpenIdx] = useState(0);

  useEffect(() => {
    apiRequest('/support/faqs').then((r) => setFaqs(r.faqs || [])).catch(() => {});
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="text-center space-y-2">
        <p className="text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">Everything You Need to Know</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold">Frequently Asked Questions</h1>
      </div>
      <div className="space-y-3">
        {faqs.map((f, idx) => (
          <div key={idx} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] overflow-hidden">
            <button
              onClick={() => setOpenIdx(openIdx === idx ? -1 : idx)}
              className="w-full p-5 text-left flex items-center justify-between gap-4 font-semibold text-sm sm:text-base"
            >
              <span>{f.q}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${openIdx === idx ? 'rotate-180' : ''}`} />
            </button>
            {openIdx === idx && <div className="px-5 pb-5 text-sm text-[#6C5D60] leading-relaxed">{f.a}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-5 text-sm text-[#6C5D60] leading-relaxed">
      <h1 className="font-display text-4xl font-semibold text-[#23191B]">Privacy Policy</h1>
      <p>Noor &amp; Zari Couture Rentals collects only the personal, delivery, and measurement details needed to custom-fit, dispatch, and recover your rental outfits securely.</p>
      <p>Passwords are cryptographically salted and hashed. Uploaded photos for Virtual Fit Check stay inside your browser session unless explicitly submitted with review photo consent.</p>
      <p>Payment credentials are never stored in our database; live card/UPI authorizations are designed to run via Razorpay tokenized checkout.</p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-5 text-sm text-[#6C5D60] leading-relaxed">
      <h1 className="font-display text-4xl font-semibold text-[#23191B]">Rental Terms &amp; Conditions</h1>
      <ul className="list-disc list-inside space-y-2">
        <li>Rental durations are 3, 5, or 7 calendar days inclusive of delivery and scheduled return dates.</li>
        <li>Refundable security deposits are returned within 24–48 hours following boutique inspection.</li>
        <li>Late returns beyond the agreed return date incur ₹1,500 per additional day.</li>
        <li>Do not iron, pin through delicate silk lace, or wash outfits—French dry-cleaning is included.</li>
      </ul>
    </div>
  );
}

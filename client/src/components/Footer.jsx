import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Facebook, Youtube, Mail, MapPin, Phone, ArrowRight } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiRequest('/support/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      addToast(res.message, 'success');
      setEmail('');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#23191B] text-[#FAF8F4] mt-20 border-t border-[#C69C5E]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-white/10">
          <div className="lg:col-span-2 space-y-4">
            <div>
              <h3 className="font-display text-3xl font-semibold text-[#E9C6CA]">Noor &amp; Zari</h3>
              <p className="text-xs uppercase tracking-[0.26em] text-[#C69C5E] mt-1">
                Look Like a Dream. Pay Only for the Occasion.
              </p>
            </div>
            <p className="text-sm text-[#E5DBD0]/80 leading-relaxed max-w-md">
              India’s premier luxury bridal and wedding couture rental atelier. Wear authentic designer lehengas, gowns, and heirloom weaves at 8–12% of retail price—steam-pressed, custom-fitted, and insured.
            </p>
            <form onSubmit={handleSubscribe} className="flex items-center gap-2 max-w-md pt-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-[#C69C5E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Join the Private Trousseau List"
                  className="w-full bg-white/5 border border-white/15 rounded-full pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#C69C5E]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="btn-champagne px-5 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                {submitting ? 'Joining...' : 'Subscribe'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="flex items-center gap-3 pt-2">
              <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram" className="p-2 rounded-full bg-white/5 hover:bg-[#6B1D2F] transition-colors">
                <Instagram className="w-4 h-4 text-[#E9C6CA]" />
              </a>
              <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook" className="p-2 rounded-full bg-white/5 hover:bg-[#6B1D2F] transition-colors">
                <Facebook className="w-4 h-4 text-[#E9C6CA]" />
              </a>
              <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube" className="p-2 rounded-full bg-white/5 hover:bg-[#6B1D2F] transition-colors">
                <Youtube className="w-4 h-4 text-[#E9C6CA]" />
              </a>
            </div>
          </div>

          <div>
            <h4 className="font-display text-lg font-semibold text-[#C69C5E] mb-4">Collections</h4>
            <ul className="space-y-2.5 text-sm text-[#E5DBD0]/85">
              <li><Link to="/bridal-collection" className="hover:text-[#E9C6CA]">Bridal Collection</Link></li>
              <li><Link to="/wedding-collection" className="hover:text-[#E9C6CA]">Wedding Collection</Link></li>
              <li><Link to="/explore?category=bridal-lehenga" className="hover:text-[#E9C6CA]">Bridal Lehengas</Link></li>
              <li><Link to="/explore?category=wedding-gowns" className="hover:text-[#E9C6CA]">Wedding Gowns</Link></li>
              <li><Link to="/explore?category=reception-dresses" className="hover:text-[#E9C6CA]">Reception Dresses</Link></li>
              <li><Link to="/explore?category=mens-wedding-wear" className="hover:text-[#E9C6CA]">Men’s Groom Wear</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-lg font-semibold text-[#C69C5E] mb-4">Services &amp; Care</h4>
            <ul className="space-y-2.5 text-sm text-[#E5DBD0]/85">
              <li><Link to="/virtual-try-on" className="hover:text-[#E9C6CA]">Virtual Fit Check</Link></li>
              <li><Link to="/makeup-styling" className="hover:text-[#E9C6CA]">Makeup &amp; Styling</Link></li>
              <li><Link to="/how-it-works" className="hover:text-[#E9C6CA]">How It Works</Link></li>
              <li><Link to="/track-delivery" className="hover:text-[#E9C6CA]">Track Delivery (30-Min Check)</Link></li>
              <li><Link to="/return-pickup" className="hover:text-[#E9C6CA]">Return &amp; Deposit Refund</Link></li>
              <li><Link to="/offers" className="hover:text-[#E9C6CA]">Offers &amp; Coupons</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-lg font-semibold text-[#C69C5E] mb-4">Atelier &amp; Legal</h4>
            <ul className="space-y-2.5 text-sm text-[#E5DBD0]/85">
              <li><Link to="/about" className="hover:text-[#E9C6CA]">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-[#E9C6CA]">Contact &amp; Support</Link></li>
              <li><Link to="/faq" className="hover:text-[#E9C6CA]">FAQ</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-[#E9C6CA]">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-[#E9C6CA]">Rental Terms &amp; Conditions</Link></li>
              <li><Link to="/bookings" className="hover:text-[#E9C6CA]">My Bookings</Link></li>
            </ul>
            <div className="mt-5 space-y-1.5 text-xs text-[#E5DBD0]/70">
              <p className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-[#C69C5E]" /> New Delhi • Mumbai • Bengaluru • Jaipur</p>
              <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-[#C69C5E]" /> +91 98110 00100</p>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E5DBD0]/60">
          <p>© {new Date().getFullYear()} Noor &amp; Zari Couture Rentals Pvt. Ltd. All rights reserved.</p>
          <p>Sanitized • Custom-Fitted • Zero-Waste Luxury Fashion</p>
        </div>
      </div>
    </footer>
  );
}

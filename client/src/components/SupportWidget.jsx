import { useState } from 'react';
import { MessageCircle, X, Send, PhoneCall, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';

export default function SupportWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: 'Namaste! Welcome to Noor & Zari Bridal Concierge. Ask about sizing, 30-min express PIN codes, deposits, or styling.',
    },
  ]);
  const [sending, setSending] = useState(false);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input.trim();
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');
    setSending(true);
    try {
      const res = await apiRequest('/support/chat', {
        method: 'POST',
        body: JSON.stringify({ message: text }),
      });
      setMessages((prev) => [...prev, { role: 'bot', text: res.reply }]);
    } catch {
      setMessages((prev) => [...prev, { role: 'bot', text: 'Our concierge is temporarily offline. Please raise a support ticket on the Contact Us page.' }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 left-5 z-40">
      {open && (
        <div className="mb-3 w-80 sm:w-96 rounded-3xl bg-[#FFFDF9] border border-[#C69C5E] shadow-2xl overflow-hidden flex flex-col">
          <div className="bg-[#6B1D2F] text-[#FAF8F4] px-4 py-3.5 flex items-center justify-between">
            <div>
              <h4 className="font-display text-lg font-semibold leading-none">Bridal Concierge</h4>
              <p className="text-[11px] text-[#E9C6CA] mt-1">Live Automated Assistant &amp; WhatsApp Desk</p>
            </div>
            <button onClick={() => setOpen(false)} className="p-1 rounded-full hover:bg-white/10">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 h-64 overflow-y-auto space-y-2.5 bg-[#FAF8F4]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-auto bg-[#6B1D2F] text-white'
                    : 'bg-[#FFFDF9] border border-[#E5DBD0] text-[#23191B]'
                }`}
              >
                {m.text}
              </div>
            ))}
            {sending && <div className="text-[11px] text-[#6C5D60] italic">Concierge typing...</div>}
          </div>

          <div className="px-3 py-2 bg-[#F2ECE4] border-t border-[#E5DBD0] flex items-center justify-between gap-2 text-[11px]">
            <a
              href="https://wa.me/919811000100?text=Hi%20Noor%20%26%20Zari%2C%20I%20need%20bridal%20styling%20assistance"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
            >
              <PhoneCall className="w-3.5 h-3.5" /> WhatsApp Stylist
            </a>
            <Link to="/contact" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 font-semibold text-[#6B1D2F] hover:underline">
              <Ticket className="w-3.5 h-3.5" /> Create Ticket
            </Link>
          </div>

          <form onSubmit={sendMessage} className="p-2.5 bg-[#FFFDF9] border-t border-[#E5DBD0] flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about fit, delivery, deposits..."
              className="flex-1 bg-[#FAF8F4] border border-[#E5DBD0] rounded-full px-3.5 py-2 text-xs outline-none focus:border-[#6B1D2F]"
            />
            <button type="submit" className="btn-burgundy p-2 rounded-full">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen(!open)}
        className="btn-burgundy px-4 py-3 rounded-full shadow-xl inline-flex items-center gap-2 text-xs font-semibold"
      >
        <MessageCircle className="w-4 h-4 text-[#E9C6CA]" />
        <span>Stylist Support</span>
      </button>
    </div>
  );
}

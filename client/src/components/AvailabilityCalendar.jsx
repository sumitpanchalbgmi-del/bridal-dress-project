import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalIcon } from 'lucide-react';

export default function AvailabilityCalendar({ bookedRanges = [], selectedSize, sizeStock = {}, startDate, endDate, onSelectStart }) {
  const [cursor, setCursor] = useState(() => {
    const base = startDate ? new Date(`${startDate}T00:00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIdx = new Date(year, month, 1).getDay();

  const totalStock = Number(sizeStock[selectedSize] || 1);

  const dayStatusMap = useMemo(() => {
    const map = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const busyCount = bookedRanges.filter(
        (r) => (!selectedSize || r.size === selectedSize) && r.start_date <= iso && r.end_date >= iso
      ).length;
      map[iso] = busyCount >= totalStock ? 'booked' : 'available';
    }
    return map;
  }, [bookedRanges, selectedSize, totalStock, year, month, daysInMonth]);

  const monthLabel = cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="rounded-2xl border border-[#E5DBD0] bg-[#FFFDF9] p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#23191B]">
          <CalIcon className="w-4 h-4 text-[#6B1D2F]" />
          <span>Availability Calendar ({selectedSize || 'All Sizes'})</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-full hover:bg-[#F2ECE4]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold min-w-[110px] text-center">{monthLabel}</span>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-full hover:bg-[#F2ECE4]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#6C5D60] mb-1.5">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-xs">
        {Array.from({ length: firstDayIdx }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isPast = iso < todayIso;
          const isBooked = dayStatusMap[iso] === 'booked';
          const isSelectedRange = startDate && endDate && iso >= startDate && iso <= endDate;

          return (
            <button
              key={iso}
              type="button"
              disabled={isPast || isBooked}
              onClick={() => onSelectStart?.(iso)}
              className={`h-8 rounded-lg font-medium transition-all ${
                isSelectedRange
                  ? 'bg-[#6B1D2F] text-white font-semibold'
                  : isBooked
                  ? 'bg-[#E9C6CA]/50 text-[#6B1D2F]/60 line-through cursor-not-allowed'
                  : isPast
                  ? 'text-[#6C5D60]/40 cursor-not-allowed'
                  : 'hover:bg-[#F2ECE4] text-[#23191B]'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 mt-3 pt-2.5 border-t border-[#EFE7DC] text-[11px] text-[#6C5D60]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#6B1D2F]" /> Selected Rental
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#E9C6CA]" /> Booked (Unavailable)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm border border-[#C69C5E]" /> Click date to set start
        </span>
      </div>
    </div>
  );
}

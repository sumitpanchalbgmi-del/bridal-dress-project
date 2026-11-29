import { useState, useEffect } from 'react';
import { Ruler, X, Sparkles, Check } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SmartSizeModal({ isOpen, onClose, onApplySize }) {
  const { user, measurements, refreshProfile } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    bust: 35,
    waist: 28,
    hip: 38,
    shoulder: 14.5,
    height_cm: 164,
    dress_length: 'Standard Floor Length (57–58 in)',
    fit_notes: '',
  });
  const [recommendation, setRecommendation] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (measurements) {
      setForm({
        bust: measurements.bust || 35,
        waist: measurements.waist || 28,
        hip: measurements.hip || 38,
        shoulder: measurements.shoulder || 14.5,
        height_cm: measurements.height_cm || 164,
        dress_length: measurements.dress_length || 'Standard Floor Length (57–58 in)',
        fit_notes: measurements.fit_notes || '',
      });
    }
  }, [measurements]);

  if (!isOpen) return null;

  const calculateFit = async () => {
    try {
      const res = await apiRequest('/auth/size-recommend', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setRecommendation(res);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const saveAndApply = async () => {
    setSaving(true);
    try {
      const recRes = await apiRequest('/auth/size-recommend', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setRecommendation(recRes);

      if (user) {
        await apiRequest('/auth/measurements', {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        await refreshProfile();
        addToast(`Saved measurements & applied Size ${recRes.recommended_size}`, 'success');
      } else {
        addToast(`Applied recommended Size ${recRes.recommended_size}`, 'success');
      }
      onApplySize?.(recRes.recommended_size, form);
      onClose();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <div className="bg-[#FFFDF9] border border-[#C69C5E] rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EFE7DC]">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#A57C40]">
              <Ruler className="w-4 h-4" /> Smart Size &amp; Custom Fit
            </span>
            <h3 className="font-display text-2xl font-semibold text-[#23191B] mt-1">
              Find Your Bespoke Bridal Fit
            </h3>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-[#F2ECE4]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-5">
          {[
            { key: 'bust', label: 'Bust (inches)' },
            { key: 'waist', label: 'Waist (inches)' },
            { key: 'hip', label: 'Hip (inches)' },
            { key: 'shoulder', label: 'Shoulder (inches)' },
            { key: 'height_cm', label: 'Height (cm)' },
          ].map((f) => (
            <label key={f.key} className="block">
              <span className="text-xs font-semibold text-[#6C5D60]">{f.label}</span>
              <input
                type="number"
                step="0.5"
                value={form[f.key]}
                onChange={(e) => setForm({ ...form, [f.key]: Number(e.target.value) })}
                className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm focus:outline-none focus:border-[#6B1D2F]"
              />
            </label>
          ))}

          <label className="block col-span-2 sm:col-span-1">
            <span className="text-xs font-semibold text-[#6C5D60]">Dress Length</span>
            <select
              value={form.dress_length}
              onChange={(e) => setForm({ ...form, dress_length: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm focus:outline-none focus:border-[#6B1D2F]"
            >
              <option>Petite (54–55 in)</option>
              <option>Standard Floor Length (57–58 in)</option>
              <option>Tall Couture (60–62 in)</option>
              <option>With Heels (+3 in)</option>
            </select>
          </label>
        </div>

        <label className="block mt-4">
          <span className="text-xs font-semibold text-[#6C5D60]">Fit Assistance Notes (blouse margin, heel height, drape preference)</span>
          <textarea
            rows={2}
            value={form.fit_notes}
            onChange={(e) => setForm({ ...form, fit_notes: e.target.value })}
            placeholder="e.g., Wearing 3-inch bridal wedges, need 1-inch blouse side margin..."
            className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm focus:outline-none focus:border-[#6B1D2F]"
          />
        </label>

        {recommendation && (
          <div className="mt-4 p-4 rounded-2xl bg-[#F2ECE4] border border-[#C69C5E]/60 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-[#6B1D2F] shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold text-[#23191B]">
                Recommended Size: <span className="text-[#6B1D2F] text-base">{recommendation.recommended_size}</span> • {recommendation.recommended_length}
              </p>
              <p className="text-xs text-[#6C5D60] mt-1">{recommendation.alteration_note}</p>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={calculateFit}
            className="px-4 py-2.5 rounded-full border border-[#C69C5E] text-xs font-semibold hover:bg-[#F2ECE4]"
          >
            Preview Size Recommendation
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={saveAndApply}
            className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Applying...' : 'Apply Recommended Fit'}
          </button>
        </div>
      </div>
    </div>
  );
}

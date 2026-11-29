import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Upload, Sparkles, Sliders, Info, Ruler, CheckCircle2 } from 'lucide-react';
import { apiRequest, formatINR } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function VirtualTryOnPage() {
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const [dresses, setDresses] = useState([]);
  const [selectedDress, setSelectedDress] = useState(null);
  const [userPhoto, setUserPhoto] = useState(null);
  const [transform, setTransform] = useState({ scale: 82, offsetY: 16, offsetX: 0, opacity: 86 });
  const [measurements, setMeasurements] = useState({ bust: 35, waist: 28, hip: 38, height_cm: 164 });
  const [fitResult, setFitResult] = useState(null);

  useEffect(() => {
    apiRequest('/dresses').then((res) => {
      const list = res.dresses || [];
      setDresses(list);
      const preselect = searchParams.get('dress');
      const found = preselect ? list.find((d) => d.slug === preselect) : list[0];
      setSelectedDress(found || list[0] || null);
    });
  }, [searchParams]);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setUserPhoto(reader.result);
    reader.readAsDataURL(file);
    addToast('Photo loaded into Virtual Fit Studio', 'success');
  };

  const runFitPrediction = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/auth/size-recommend', {
        method: 'POST',
        body: JSON.stringify(measurements),
      });
      setFitResult(res);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5DBD0] pb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.25em] text-[#A57C40] font-semibold">
            <Sparkles className="w-4 h-4 text-[#6B1D2F]" /> Virtual Fit Check Studio
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold mt-1">Virtual Outfit Preview &amp; Fit Check</h1>
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F2ECE4] border border-[#C69C5E] text-xs font-semibold text-[#6B1D2F]">
          <Info className="w-4 h-4 shrink-0" />
          <span>Interactive Preview Mode — External AI Try-On API Ready</span>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Preview Stage */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative aspect-[3/4] max-h-[640px] mx-auto rounded-3xl border-2 border-[#C69C5E]/60 bg-[#F2ECE4] overflow-hidden shadow-inner flex items-center justify-center">
            {userPhoto ? (
              <img src={userPhoto} alt="Uploaded portrait" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center p-8 space-y-3 max-w-xs">
                <Upload className="w-10 h-10 text-[#A57C40] mx-auto" />
                <h3 className="font-display text-2xl font-semibold">Upload Your Full-Length Photo</h3>
                <p className="text-xs text-[#6C5D60]">
                  Your photo stays privately in your browser session. Upload a standing portrait to align any designer outfit over your silhouette.
                </p>
              </div>
            )}

            {selectedDress && (
              <img
                src={selectedDress.images?.[0]}
                alt={selectedDress.name}
                style={{
                  transform: `translate(${transform.offsetX}%, ${transform.offsetY}%) scale(${transform.scale / 100})`,
                  opacity: userPhoto ? transform.opacity / 100 : 0.95,
                  mixBlendMode: userPhoto ? 'multiply' : 'normal',
                }}
                className="absolute inset-0 w-full h-full object-contain pointer-events-none transition-all duration-150"
              />
            )}

            <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#23191B]/80 text-[#FAF8F4] text-[10px] uppercase tracking-widest">
              Preview Feature • Not Live Diffusion AI
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFDF9] p-4 rounded-2xl border border-[#E5DBD0]">
            <label className="btn-burgundy px-5 py-2.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-2">
              <Upload className="w-4 h-4" />
              <span>{userPhoto ? 'Change Photo' : 'Upload Your Photo'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
            {userPhoto && (
              <button onClick={() => setUserPhoto(null)} className="text-xs text-[#6B1D2F] font-semibold hover:underline">
                Clear Photo
              </button>
            )}
            {selectedDress && (
              <Link to={`/dress/${selectedDress.slug}`} className="btn-champagne px-5 py-2.5 rounded-full text-xs font-semibold">
                Book This Dress ({formatINR(selectedDress.rental_price_3day)})
              </Link>
            )}
          </div>
        </div>

        {/* Controls & Dress Selector */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-4">
            <h3 className="font-display text-2xl font-semibold flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#6B1D2F]" /> 1. Choose Outfit &amp; Align Silhouette
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {dresses.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDress(d)}
                  className={`rounded-xl overflow-hidden border-2 text-left transition-all ${
                    selectedDress?.id === d.id ? 'border-[#6B1D2F] ring-2 ring-[#C69C5E]/40' : 'border-[#E5DBD0]'
                  }`}
                >
                  <img src={d.images?.[0]} alt={d.name} className="w-full h-24 object-cover object-top" />
                  <p className="text-[10px] font-semibold p-1.5 line-clamp-1 bg-[#FAF8F4]">{d.name}</p>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 text-xs">
              <label>
                Outfit Scale ({transform.scale}%)
                <input type="range" min={50} max={130} value={transform.scale} onChange={(e) => setTransform({ ...transform, scale: Number(e.target.value) })} className="w-full accent-[#6B1D2F]" />
              </label>
              <label>
                Blend Opacity ({transform.opacity}%)
                <input type="range" min={40} max={100} value={transform.opacity} onChange={(e) => setTransform({ ...transform, opacity: Number(e.target.value) })} className="w-full accent-[#6B1D2F]" />
              </label>
              <label>
                Vertical Position ({transform.offsetY}%)
                <input type="range" min={-20} max={35} value={transform.offsetY} onChange={(e) => setTransform({ ...transform, offsetY: Number(e.target.value) })} className="w-full accent-[#6B1D2F]" />
              </label>
              <label>
                Horizontal Offset ({transform.offsetX}%)
                <input type="range" min={-25} max={25} value={transform.offsetX} onChange={(e) => setTransform({ ...transform, offsetX: Number(e.target.value) })} className="w-full accent-[#6B1D2F]" />
              </label>
            </div>
          </div>

          <form onSubmit={runFitPrediction} className="rounded-2xl bg-[#FFFDF9] border border-[#E5DBD0] p-5 space-y-4">
            <h3 className="font-display text-2xl font-semibold flex items-center gap-2">
              <Ruler className="w-5 h-5 text-[#6B1D2F]" /> 2. Smart Size &amp; Length Predictor
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {[
                { key: 'bust', label: 'Bust (in)' },
                { key: 'waist', label: 'Waist (in)' },
                { key: 'hip', label: 'Hip (in)' },
                { key: 'height_cm', label: 'Height (cm)' },
              ].map((m) => (
                <label key={m.key} className="font-semibold text-[#6C5D60]">
                  {m.label}
                  <input
                    type="number"
                    value={measurements[m.key]}
                    onChange={(e) => setMeasurements({ ...measurements, [m.key]: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-[#E5DBD0] bg-[#FAF8F4] px-3 py-2 text-sm text-[#23191B]"
                  />
                </label>
              ))}
            </div>
            <button type="submit" className="btn-burgundy px-6 py-2.5 rounded-full text-xs font-semibold">
              Calculate Recommended Fit
            </button>

            {fitResult && (
              <div className="p-4 rounded-2xl bg-[#F2ECE4] border border-[#C69C5E] flex items-start gap-3 text-xs">
                <CheckCircle2 className="w-5 h-5 text-[#6B1D2F] shrink-0" />
                <div>
                  <p className="font-semibold text-sm">
                    Best Fit: <span className="text-[#6B1D2F]">Size {fitResult.recommended_size}</span> • {fitResult.recommended_length}
                  </p>
                  <p className="text-[#6C5D60] mt-1">{fitResult.alteration_note}</p>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

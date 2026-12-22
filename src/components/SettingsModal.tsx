import React from 'react';
import { X } from 'lucide-react';
import { GameSettings, GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const isAr = settings.language === 'ar';
  const set = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.88)' }}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto horror-scroll border border-[#c7bca3]/30 p-6 text-[#ece6d8]"
        style={{ backgroundColor: '#121714' }}
      >
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#c7bca3]/15">
          <h2 className="text-xl font-bold">{isAr ? 'الإعدادات' : 'Settings'}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق الإعدادات' : 'Close settings'}
            className="w-8 h-8 flex items-center justify-center border border-[#c7bca3]/25 hover:border-[#d99a4e] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          {/* Language */}
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="lang-select">{isAr ? 'اللغة' : 'Language'}</label>
            <div className="flex gap-1.5" id="lang-select">
              <button
                type="button"
                onClick={() => set('language', 'ar')}
                className={`px-3 py-1.5 text-xs border cursor-pointer ${
                  settings.language === 'ar'
                    ? 'bg-[#d99a4e] text-[#0f1311] border-[#d99a4e] font-bold'
                    : 'border-[#c7bca3]/25 text-[#c7bca3]'
                }`}
              >
                العربية
              </button>
              <button
                type="button"
                onClick={() => set('language', 'en')}
                className={`px-3 py-1.5 text-xs border cursor-pointer ${
                  settings.language === 'en'
                    ? 'bg-[#d99a4e] text-[#0f1311] border-[#d99a4e] font-bold'
                    : 'border-[#c7bca3]/25 text-[#c7bca3]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Subtitles */}
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="subs-toggle">{isAr ? 'الترجمة والنصوص' : 'Subtitles'}</label>
            <button
              id="subs-toggle"
              type="button"
              onClick={() => set('subtitles', !settings.subtitles)}
              className={`px-4 py-1.5 text-xs border cursor-pointer ${
                settings.subtitles
                  ? 'bg-[#2a5c3f] border-[#6ea68f] text-[#f2ece0]'
                  : 'border-[#c7bca3]/25 text-[#c7bca3]'
              }`}
            >
              {settings.subtitles ? (isAr ? 'مفعّلة' : 'ON') : isAr ? 'متوقفة' : 'OFF'}
            </button>
          </div>

          {/* SFX Volume */}
          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="sfx-vol">{isAr ? 'مستوى المؤثرات الصوتية' : 'SFX Volume'}</label>
              <span className="font-mono-tab text-xs text-[#d99a4e]">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              id="sfx-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => set('sfxVolume', Number(e.target.value))}
              className="w-full accent-[#d99a4e]"
            />
          </div>

          {/* Music Volume */}
          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="music-vol">{isAr ? 'صوت الموسيقى والأجواء' : 'Music & Ambience'}</label>
              <span className="font-mono-tab text-xs text-[#d99a4e]">{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              id="music-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => set('musicVolume', Number(e.target.value))}
              className="w-full accent-[#d99a4e]"
            />
          </div>

          {/* Gamma / Brightness */}
          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="gamma-range">{isAr ? 'الجاما / سطوع الرؤية' : 'Gamma / Brightness'}</label>
              <span className="font-mono-tab text-xs text-[#d99a4e]">{Math.round(settings.gamma * 100)}%</span>
            </div>
            <input
              id="gamma-range"
              type="range"
              min={0.25}
              max={1.4}
              step={0.05}
              value={settings.gamma}
              onChange={(e) => set('gamma', Number(e.target.value))}
              className="w-full accent-[#d99a4e]"
            />
            <div className="flex justify-between text-[11px] text-[#c7bca3]/65 mt-1">
              <span>{isAr ? 'داكن (رعب حقيقي)' : 'Dark Horror'}</span>
              <span>{isAr ? 'واضح' : 'Bright'}</span>
            </div>
          </div>

          {/* Atmospheric Fog Toggle */}
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="fog-toggle">{isAr ? 'الضباب والظلام المحيطي' : 'Atmospheric Fog'}</label>
            <button
              id="fog-toggle"
              type="button"
              onClick={() => set('fogEnabled', !settings.fogEnabled)}
              className={`px-4 py-1.5 text-xs border cursor-pointer ${
                settings.fogEnabled
                  ? 'bg-[#2a5c3f] border-[#6ea68f] text-[#f2ece0]'
                  : 'border-[#c7bca3]/25 text-[#c7bca3]'
              }`}
            >
              {settings.fogEnabled ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'متوقف' : 'OFF'}
            </button>
          </div>

          {/* Graphics Quality */}
          <div className="flex items-center justify-between gap-4">
            <span>{isAr ? 'جودة الرسومات والظلال' : 'Graphics & Shadows'}</span>
            <div className="flex gap-1.5">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => set('graphicsQuality', q)}
                  className={`px-3 py-1.5 text-xs border cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-[#d99a4e] text-[#0f1311] border-[#d99a4e] font-bold'
                      : 'border-[#c7bca3]/25 text-[#c7bca3]'
                  }`}
                >
                  {q === 'low' ? (isAr ? 'منخفضة' : 'Low') : q === 'medium' ? (isAr ? 'متوسطة' : 'Med') : isAr ? 'عالية' : 'High'}
                </button>
              ))}
            </div>
          </div>

          {/* Mouse Sensitivity */}
          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="mouse-sens">{isAr ? 'حساسية الماوس' : 'Mouse Sensitivity'}</label>
              <span className="font-mono-tab text-xs text-[#d99a4e]">{settings.mouseSensitivity.toFixed(1)}x</span>
            </div>
            <input
              id="mouse-sens"
              type="range"
              min={0.3}
              max={2.4}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => set('mouseSensitivity', Number(e.target.value))}
              className="w-full accent-[#d99a4e]"
            />
          </div>

          {/* FOV */}
          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="fov-range">{isAr ? 'مجال الرؤية (FOV)' : 'Field of View (FOV)'}</label>
              <span className="font-mono-tab text-xs text-[#d99a4e]">{settings.fov}°</span>
            </div>
            <input
              id="fov-range"
              type="range"
              min={60}
              max={95}
              step={1}
              value={settings.fov}
              onChange={(e) => set('fov', Number(e.target.value))}
              className="w-full accent-[#d99a4e]"
            />
          </div>

          {/* Resolution Scale */}
          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="res-scale">{isAr ? 'دقة العرض' : 'Resolution Scale'}</label>
              <span className="font-mono-tab text-xs text-[#d99a4e]">{Math.round(settings.resolutionScale * 100)}%</span>
            </div>
            <input
              id="res-scale"
              type="range"
              min={0.6}
              max={1.0}
              step={0.05}
              value={settings.resolutionScale}
              onChange={(e) => set('resolutionScale', Number(e.target.value))}
              className="w-full accent-[#d99a4e]"
            />
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[#c7bca3]/15 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 text-sm font-bold bg-[#d99a4e] text-[#0f1311] hover:bg-[#e5aa62] cursor-pointer"
          >
            {isAr ? 'حفظ وإغلاق' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};

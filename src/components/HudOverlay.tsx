import React from 'react';
import { Backpack, Flashlight, Pause, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot, Language } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  lang: Language;
  subtitlesEnabled: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenInventory: () => void;
  onToggleFlashlight: () => void;
  onInteract: () => void;
  onTouchMove: (x: number, z: number) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  lang,
  subtitlesEnabled,
  muted,
  onToggleMute,
  onPause,
  onOpenInventory,
  onToggleFlashlight,
  onInteract,
  onTouchMove,
}) => {
  const isAr = lang === 'ar';
  const showSaveToast = Date.now() - hud.saveFlashAt < 2500;
  const floorLabel =
    hud.floor === -1
      ? isAr ? 'القبو' : 'B1'
      : hud.floor === 0
      ? isAr ? 'الأرضي' : 'GF'
      : hud.floor === 1
      ? isAr ? 'الثاني' : '2F'
      : isAr ? 'السطح' : 'RF';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Subtle panic heartbeat vignette when Entity is near */}
      {hud.panicLevel > 0.15 && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            background: `radial-gradient(circle, transparent 48%, rgba(120, 22, 18, ${Math.min(0.68, hud.panicLevel * 0.65)}) 100%)`,
          }}
        />
      )}

      {/* Hiding locker slit vignette */}
      {hud.hiding && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,10,9,0.92) 0%, transparent 28%, transparent 72%, rgba(8,10,9,0.92) 100%)',
          }}
        />
      )}

      {/* Top perimeter bar: Zone + Objective (left/start) & Utility buttons (right/end) */}
      <div className="flex items-start justify-between p-4 md:p-5 gap-4">
        <div
          className="px-3.5 py-2 border border-[#c7bca3]/20 max-w-md"
          style={{ backgroundColor: 'rgba(13, 17, 15, 0.78)' }}
        >
          <div className="flex items-center gap-2 text-xs text-[#d99a4e] font-semibold">
            <span>{isAr ? `الفصل ${hud.chapter}` : `CH ${hud.chapter}`}</span>
            <span aria-hidden="true">·</span>
            <span>{floorLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#ece6d8]">{hud.zoneName[lang]}</span>
          </div>
          <p className="text-xs text-[#c7bca3]/90 mt-1 leading-snug">
            {hud.objective[lang]}
          </p>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={isAr ? 'الحقيبة المدرسية' : 'Open backpack'}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenInventory();
            }}
            className="w-10 h-10 flex items-center justify-center border border-[#c7bca3]/25 text-[#ece6d8] hover:border-[#d99a4e] hover:text-[#d99a4e] transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(13, 17, 15, 0.8)' }}
          >
            <Backpack className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={isAr ? 'كتم الصوت' : 'Toggle mute'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-10 h-10 flex items-center justify-center border border-[#c7bca3]/25 text-[#ece6d8] hover:border-[#d99a4e] hover:text-[#d99a4e] transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(13, 17, 15, 0.8)' }}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={isAr ? 'إيقاف مؤقت' : 'Pause'}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-10 h-10 flex items-center justify-center border border-[#c7bca3]/25 text-[#ece6d8] hover:border-[#d99a4e] hover:text-[#d99a4e] transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(13, 17, 15, 0.8)' }}
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center subtle crosshair */}
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full pointer-events-none"
        style={{
          backgroundColor: hud.interactPrompt ? '#d99a4e' : 'rgba(236, 230, 216, 0.65)',
          boxShadow: '0 0 0 2px rgba(10,12,11,0.55)',
        }}
      />

      {/* Center interaction prompt (below crosshair) */}
      {hud.interactPrompt && (
        <div className="fixed left-1/2 top-[56%] -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onInteract}
            className="px-4 py-2 text-xs md:text-sm font-semibold text-[#ece6d8] border border-[#d99a4e]/70 flex items-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'rgba(13, 17, 15, 0.88)' }}
          >
            <span className="font-mono-tab text-[#d99a4e]">[E]</span>
            <span>{hud.interactPrompt.label[lang]}</span>
          </button>
        </div>
      )}

      {/* PA / Story Subtitles */}
      {subtitlesEnabled && hud.subtitle && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 w-[min(640px,92vw)] text-center pointer-events-none">
          <div
            className="px-5 py-2.5 border border-[#c7bca3]/20 inline-block"
            style={{ backgroundColor: 'rgba(11, 14, 12, 0.86)' }}
          >
            <div className="text-[11px] font-semibold text-[#d99a4e] mb-0.5">
              {hud.subtitle.speaker[lang]}
            </div>
            <div className="text-sm text-[#f2ece0] leading-relaxed">
              {hud.subtitle.text[lang]}
            </div>
          </div>
        </div>
      )}

      {/* Bottom corner readout cluster: Flashlight battery + Stamina + Bag count */}
      <div className="fixed bottom-4 start-4 flex items-center gap-3">
        <div
          className="px-3.5 py-2 border border-[#c7bca3]/20 flex items-center gap-4 text-xs"
          style={{ backgroundColor: 'rgba(13, 17, 15, 0.78)' }}
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={onToggleFlashlight}
            className="flex items-center gap-1.5 pointer-events-auto cursor-pointer"
            aria-label={isAr ? 'تشغيل أو إطفاء المصباح' : 'Toggle flashlight'}
          >
            <Flashlight className={`w-3.5 h-3.5 ${hud.flashlightOn ? 'text-[#d99a4e]' : 'text-[#c7bca3]/50'}`} />
            <span className="font-mono-tab text-[#ece6d8]">{hud.battery}%</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-[#c7bca3]/70">{isAr ? 'طاقة' : 'STM'}</span>
            <div className="w-16 h-1.5 bg-[#2a312d] overflow-hidden">
              <div
                className="h-full bg-[#c7bca3]"
                style={{ width: `${hud.stamina}%` }}
              />
            </div>
          </div>

          <span className="font-mono-tab text-[#c7bca3]/85">
            {hud.inventoryCount}/{hud.maxInventorySlots}
          </span>
          {hud.crouching && (
            <span className="text-[#d99a4e] font-semibold">
              {isAr ? 'منحنٍ' : 'CROUCH'}
            </span>
          )}
        </div>
      </div>

      {/* Save notice */}
      {showSaveToast && (
        <div
          className="fixed bottom-4 end-4 px-3 py-1.5 text-xs text-[#d99a4e] border border-[#d99a4e]/40"
          style={{ backgroundColor: 'rgba(13, 17, 15, 0.85)' }}
        >
          {isAr ? 'تم الحفظ' : 'Checkpoint Saved'}
        </div>
      )}

      {/* Touch controls only shown on touch devices */}
      {hud.isTouchDevice && (
        <div className="fixed bottom-16 start-4 grid grid-cols-3 gap-1 pointer-events-auto">
          <div />
          <button
            type="button"
            onTouchStart={() => onTouchMove(0, -1)}
            onTouchEnd={() => onTouchMove(0, 0)}
            className="w-11 h-11 bg-[#0f1311]/80 border border-[#c7bca3]/30 text-[#ece6d8] text-xs"
          >
            ▲
          </button>
          <div />
          <button
            type="button"
            onTouchStart={() => onTouchMove(-1, 0)}
            onTouchEnd={() => onTouchMove(0, 0)}
            className="w-11 h-11 bg-[#0f1311]/80 border border-[#c7bca3]/30 text-[#ece6d8] text-xs"
          >
            ◀
          </button>
          <button
            type="button"
            onTouchStart={() => onTouchMove(0, 1)}
            onTouchEnd={() => onTouchMove(0, 0)}
            className="w-11 h-11 bg-[#0f1311]/80 border border-[#c7bca3]/30 text-[#ece6d8] text-xs"
          >
            ▼
          </button>
          <button
            type="button"
            onTouchStart={() => onTouchMove(1, 0)}
            onTouchEnd={() => onTouchMove(0, 0)}
            className="w-11 h-11 bg-[#0f1311]/80 border border-[#c7bca3]/30 text-[#ece6d8] text-xs"
          >
            ▶
          </button>
        </div>
      )}
    </div>
  );
};

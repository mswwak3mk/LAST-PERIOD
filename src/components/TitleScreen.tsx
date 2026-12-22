import React, { useState } from 'react';
import { CHAPTERS, CONTROLS_HINT, SCHOOL_YEAR_GREG, SCHOOL_YEAR_HIJRI } from '../game/content';
import { EndingId, Language } from '../game/types';

interface TitleScreenProps {
  lang: Language;
  hasSave: boolean;
  highestChapter: number;
  unlockedEndings: EndingId[];
  onNewGame: (chapter?: number) => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  onToggleLanguage: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lang,
  hasSave,
  highestChapter,
  unlockedEndings,
  onNewGame,
  onContinue,
  onOpenSettings,
  onToggleLanguage,
}) => {
  const [subView, setSubView] = useState<'main' | 'chapters' | 'controls' | 'credits'>('main');
  const isAr = lang === 'ar';

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-auto"
      style={{
        background: isAr
          ? 'linear-gradient(265deg, rgba(9,12,11,0.93) 0%, rgba(9,12,11,0.72) 42%, rgba(9,12,11,0.16) 100%), linear-gradient(0deg, rgba(9,12,11,0.75) 0%, transparent 18%)'
          : 'linear-gradient(95deg, rgba(9,12,11,0.93) 0%, rgba(9,12,11,0.72) 42%, rgba(9,12,11,0.16) 100%), linear-gradient(0deg, rgba(9,12,11,0.75) 0%, transparent 18%)',
      }}
    >
      {/* Top quiet header line */}
      <div className="flex items-center justify-between text-xs text-[#c7bca3]/80">
        <div className="flex items-center gap-2 font-mono-tab">
          <span>{SCHOOL_YEAR_HIJRI}</span>
          <span aria-hidden="true">·</span>
          <span>{SCHOOL_YEAR_GREG}</span>
          <span aria-hidden="true">·</span>
          <span>01:42</span>
        </div>
        <button
          type="button"
          onClick={onToggleLanguage}
          className="px-3 py-1.5 text-xs font-semibold text-[#ece6d8] border border-[#c7bca3]/30 hover:border-[#d99a4e] hover:text-[#d99a4e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 19, 17, 0.78)' }}
        >
          {isAr ? 'English' : 'العربية'}
        </button>
      </div>

      {/* Main focal lockup anchored over negative space */}
      <div className="max-w-xl my-auto">
        {subView === 'main' && (
          <div>
            {/* Custom SVG emblem + editorial title lockup */}
            <div className="mb-8">
              <svg
                viewBox="0 0 64 24"
                className="w-16 h-6 mb-4 text-[#d99a4e]"
                aria-hidden="true"
              >
                <line x1="0" y1="12" x2="22" y2="12" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="32" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <line x1="32" y1="12" x2="32" y2="7.5" stroke="currentColor" strokeWidth="1.5" />
                <line x1="32" y1="12" x2="28.5" y2="14.5" stroke="#8e2a23" strokeWidth="1.5" />
                <line x1="42" y1="12" x2="64" y2="12" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <h1
                className="font-display-ar font-bold text-[#f2ece0] leading-none tracking-tight mb-2"
                style={{ fontSize: 'clamp(3.2rem, 7vw, 5.2rem)', textWrap: 'balance' }}
              >
                {isAr ? 'آخر حصة' : 'LAST PERIOD'}
              </h1>
              <p className="font-mono-tab text-sm md:text-base tracking-[0.26em] text-[#d99a4e]">
                {isAr ? 'LAST PERIOD' : 'آخر حصة · 1428 هـ'}
              </p>
            </div>

            <div className="flex flex-col items-start gap-2.5 w-64">
              <button
                type="button"
                data-start="true"
                onClick={() => onNewGame(1)}
                className="w-full py-3 px-6 text-sm md:text-base font-bold text-[#0f1311] bg-[#d99a4e] hover:bg-[#e5aa62] transition-colors text-start cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'بدء لعبة جديدة' : 'New Game'}
              </button>

              {hasSave && (
                <button
                  type="button"
                  onClick={onContinue}
                  className="w-full py-2.5 px-6 text-sm font-semibold text-[#ece6d8] border border-[#c7bca3]/35 hover:border-[#d99a4e] hover:text-[#d99a4e] transition-colors text-start cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: 'rgba(18, 23, 20, 0.85)' }}
                >
                  {isAr ? 'متابعة اللعبة' : 'Continue'}
                </button>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 text-sm text-[#c7bca3]">
                <button
                  type="button"
                  onClick={() => setSubView('chapters')}
                  className="hover:text-[#ece6d8] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'اختيار الفصل' : 'Chapters'}
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="hover:text-[#ece6d8] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'الإعدادات' : 'Settings'}
                </button>
                <button
                  type="button"
                  onClick={() => setSubView('controls')}
                  className="hover:text-[#ece6d8] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'التحكم' : 'Controls'}
                </button>
                <button
                  type="button"
                  onClick={() => setSubView('credits')}
                  className="hover:text-[#ece6d8] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'شكر وتقدير' : 'Credits'}
                </button>
              </div>
            </div>

            {unlockedEndings.length > 0 && (
              <p className="mt-6 text-xs text-[#c7bca3]/75 tabular-nums">
                {isAr
                  ? `النهايات المكتشفة: ${unlockedEndings.length} / 4`
                  : `Endings discovered: ${unlockedEndings.length} / 4`}
              </p>
            )}
          </div>
        )}

        {subView === 'chapters' && (
          <div
            className="p-6 border border-[#c7bca3]/25"
            style={{ backgroundColor: 'rgba(14, 18, 16, 0.94)' }}
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#c7bca3]/15">
              <h2 className="text-xl font-bold text-[#ece6d8]">
                {isAr ? 'اختيار الفصل' : 'Select Chapter'}
              </h2>
              <button
                type="button"
                onClick={() => setSubView('main')}
                className="text-xs text-[#d99a4e] hover:underline cursor-pointer"
              >
                {isAr ? 'رجوع' : 'Back'}
              </button>
            </div>
            <div className="space-y-2">
              {CHAPTERS.map((ch) => {
                const locked = ch.id > highestChapter;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={locked}
                    onClick={() => onNewGame(ch.id)}
                    className={`w-full p-3 text-start border transition-colors ${
                      locked
                        ? 'border-[#c7bca3]/10 text-[#c7bca3]/40 cursor-not-allowed'
                        : 'border-[#c7bca3]/25 text-[#ece6d8] hover:border-[#d99a4e] hover:bg-[#1f3b2c]/40 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">{ch.title[lang]}</span>
                      <span className="text-xs font-mono-tab">
                        {locked ? (isAr ? 'مغلق' : 'Locked') : isAr ? 'متاح' : 'Unlocked'}
                      </span>
                    </div>
                    <div className="text-xs text-[#c7bca3]/70 mt-0.5">{ch.subtitle[lang]}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {subView === 'controls' && (
          <div
            className="p-6 border border-[#c7bca3]/25"
            style={{ backgroundColor: 'rgba(14, 18, 16, 0.94)' }}
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#c7bca3]/15">
              <h2 className="text-xl font-bold text-[#ece6d8]">
                {isAr ? 'قائمة التحكم' : 'Controls'}
              </h2>
              <button
                type="button"
                onClick={() => setSubView('main')}
                className="text-xs text-[#d99a4e] hover:underline cursor-pointer"
              >
                {isAr ? 'رجوع' : 'Back'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm">
              {[
                ['W / A / S / D', isAr ? 'المشي والحركة' : 'Move'],
                ['Shift', isAr ? 'الجري' : 'Sprint'],
                ['C', isAr ? 'الانحناء والهدوء' : 'Crouch'],
                ['E', isAr ? 'التفاعل وفتح الأبواب' : 'Interact / Doors'],
                ['F', isAr ? 'المصباح اليدوي' : 'Flashlight'],
                ['B', isAr ? 'تبديل البطارية' : 'Use Battery'],
                ['Tab / I', isAr ? 'الحقيبة والمستندات' : 'Backpack & Notes'],
                ['Esc / P', isAr ? 'إيقاف مؤقت' : 'Pause'],
                ['M', isAr ? 'كتم الصوت' : 'Mute Audio'],
                [isAr ? 'الماوس / ذراع التحكم' : 'Mouse / Gamepad', isAr ? 'توجيه الكاميرا' : 'Look Around'],
              ].map(([k, v]) => (
                <React.Fragment key={k}>
                  <span className="font-mono-tab text-[#d99a4e]">{k}</span>
                  <span className="text-[#ece6d8]/90">{v}</span>
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        {subView === 'credits' && (
          <div
            className="p-6 border border-[#c7bca3]/25"
            style={{ backgroundColor: 'rgba(14, 18, 16, 0.94)' }}
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#c7bca3]/15">
              <h2 className="text-xl font-bold text-[#ece6d8]">
                {isAr ? 'شكر وتقدير' : 'Credits'}
              </h2>
              <button
                type="button"
                onClick={() => setSubView('main')}
                className="text-xs text-[#d99a4e] hover:underline cursor-pointer"
              >
                {isAr ? 'رجوع' : 'Back'}
              </button>
            </div>
            <p className="text-sm text-[#ece6d8]/85 leading-relaxed mb-3">
              {isAr
                ? 'لعبة رعب نفسي أصلية مستوحاة من ذكريات المدارس السعودية في أواخر العقد الأول من الألفينات (1428 هـ – 2007 م). جميع الشخصيات والأحداث والمخططات أصلية بالكامل.'
                : 'An original Saudi psychological horror experience inspired by late-2000s intermediate schools (1428 AH / 2007 AD). All characters, recordings, and events are fully original.'}
            </p>
            <p className="text-xs text-[#c7bca3]/70">
              {isAr ? 'بطولة القصة: خالد · الحارس أبو صالح · المدير · المعلم القديم' : 'Featuring: Khalid · Guard Abu Saleh · The Principal · Old Teacher'}
            </p>
          </div>
        )}
      </div>

      {/* Bottom borderless inline control hint */}
      <div className="text-xs text-[#c7bca3]/70">
        {CONTROLS_HINT[lang]}
      </div>
    </div>
  );
};

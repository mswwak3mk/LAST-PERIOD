import React from 'react';
import { ENDINGS } from '../game/content';
import { EndingId, Language } from '../game/types';

interface EndingScreenProps {
  endingId: EndingId;
  lang: Language;
  playTimeSec: number;
  secretsFound: number;
  totalSecrets: number;
  puzzlesSolved: number;
  totalPuzzles: number;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  endingId,
  lang,
  playTimeSec,
  secretsFound,
  totalSecrets,
  puzzlesSolved,
  totalPuzzles,
  onPlayAgain,
  onReturnTitle,
}) => {
  const def = ENDINGS[endingId] ?? ENDINGS.exit;
  const isAr = lang === 'ar';
  const mins = Math.floor(playTimeSec / 60);
  const secs = Math.floor(playTimeSec % 60);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6 pointer-events-auto"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.94)' }}
    >
      <div
        className="w-full max-w-xl p-8 border border-[#c7bca3]/30 text-[#ece6d8] text-center"
        style={{ backgroundColor: '#111512' }}
      >
        <p className="font-mono-tab text-xs tracking-[0.22em] text-[#d99a4e] mb-2">
          {isAr ? '1428 هـ – 01:42' : '1428 AH – 01:42'}
        </p>
        <h2 className="font-display-ar text-3xl md:text-4xl font-bold text-[#f2ece0] mb-1">
          {def.title[lang]}
        </h2>
        <p className="text-sm text-[#c7bca3] mb-6">{def.subtitle[lang]}</p>

        <p className="text-sm text-[#ece6d8]/90 leading-loose mb-8 text-start">
          {def.epilogue[lang]}
        </p>

        <div className="grid grid-cols-3 gap-3 mb-8 py-4 border-y border-[#c7bca3]/15">
          <div>
            <div className="font-mono-tab text-lg font-bold text-[#d99a4e]">
              {mins}:{secs.toString().padStart(2, '0')}
            </div>
            <div className="text-xs text-[#c7bca3]/70">{isAr ? 'مدة اللعب' : 'Time'}</div>
          </div>
          <div>
            <div className="font-mono-tab text-lg font-bold text-[#f2ece0]">
              {puzzlesSolved}/{totalPuzzles}
            </div>
            <div className="text-xs text-[#c7bca3]/70">{isAr ? 'الألغاز' : 'Puzzles'}</div>
          </div>
          <div>
            <div className="font-mono-tab text-lg font-bold text-[#f2ece0]">
              {secretsFound}/{totalSecrets}
            </div>
            <div className="text-xs text-[#c7bca3]/70">{isAr ? 'الأسرار' : 'Secrets'}</div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="px-6 py-2.5 text-sm font-bold bg-[#d99a4e] text-[#0f1311] hover:bg-[#e5aa62] cursor-pointer"
          >
            {isAr ? 'العب مجدداً' : 'Play Again'}
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="px-6 py-2.5 text-sm border border-[#c7bca3]/30 hover:border-[#d99a4e] cursor-pointer"
          >
            {isAr ? 'القائمة الرئيسية' : 'Main Menu'}
          </button>
        </div>
      </div>
    </div>
  );
};

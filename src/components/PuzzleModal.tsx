import React, { useState } from 'react';
import { X } from 'lucide-react';
import { PUZZLES } from '../game/content';
import { validatePuzzleSubmission } from '../game/rules';
import { Language } from '../game/types';

interface PuzzleModalProps {
  puzzleId: string;
  lang: Language;
  onSolved: (puzzleId: string) => void;
  onClose: () => void;
}

export const PuzzleModal: React.FC<PuzzleModalProps> = ({
  puzzleId,
  lang,
  onSolved,
  onClose,
}) => {
  const puzzle = PUZZLES.find((p) => p.id === puzzleId);
  const [code, setCode] = useState('');
  const [switches, setSwitches] = useState<boolean[]>([false, true, false, false]);
  const [order, setOrder] = useState<string[]>([]);
  const [error, setError] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const isAr = lang === 'ar';

  if (!puzzle) return null;

  const orderPool =
    puzzle.id === 'student_files_order'
      ? ['218', '309', '104']
      : ['C', 'A', 'B'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = validatePuzzleSubmission(puzzle.id, {
      code,
      switches,
      order,
    });
    if (ok) {
      setError(false);
      onSolved(puzzle.id);
    } else {
      setError(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.86)' }}
    >
      <form
        onSubmit={handleSubmit}
        className={`w-full max-w-md border p-6 text-[#ece6d8] ${
          puzzle.type === 'old_pc_login' ? 'crt-scanlines border-[#53d189]/40' : 'border-[#c7bca3]/30'
        }`}
        style={{ backgroundColor: puzzle.type === 'old_pc_login' ? '#0b1c15' : '#131815' }}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-[#f2ece0]">{puzzle.title[lang]}</h2>
            <p className="text-xs text-[#c7bca3]/85 mt-1 leading-relaxed">{puzzle.prompt[lang]}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 flex items-center justify-center border border-[#c7bca3]/25 hover:border-[#d99a4e] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Code input puzzles */}
        {puzzle.solutionCode !== undefined && (
          <div className="mb-4">
            <label htmlFor="puzzle-code-input" className="block text-xs text-[#c7bca3]/80 mb-1.5">
              {isAr ? 'أدخل الرمز أو كلمة المرور' : 'Enter code or password'}
            </label>
            <input
              id="puzzle-code-input"
              type="text"
              autoFocus
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setError(false);
              }}
              placeholder={isAr ? 'اكتب هنا...' : 'Type here...'}
              className="w-full px-3.5 py-2.5 bg-[#0b0e0c] border border-[#c7bca3]/35 text-[#f2ece0] font-mono-tab text-base focus:outline-none focus:border-[#d99a4e]"
            />
          </div>
        )}

        {/* Electrical breaker switches */}
        {puzzle.solutionSwitches !== undefined && (
          <div className="grid grid-cols-4 gap-3 my-5">
            {switches.map((on, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  const next = [...switches];
                  next[i] = !next[i];
                  setSwitches(next);
                  setError(false);
                }}
                className={`py-5 border text-xs font-mono-tab font-bold cursor-pointer transition-colors ${
                  on
                    ? 'bg-[#2a5c3f] border-[#6ea68f] text-[#f2ece0]'
                    : 'bg-[#2b1e1c] border-[#8e2a23] text-[#c7bca3]'
                }`}
              >
                <div className="mb-1">#{i + 1}</div>
                <div>{on ? (isAr ? 'تشغيل' : 'ON') : isAr ? 'إيقاف' : 'OFF'}</div>
              </button>
            ))}
          </div>
        )}

        {/* Order sequencing puzzles */}
        {puzzle.solutionOrder !== undefined && (
          <div className="my-4 space-y-3">
            <div className="flex items-center gap-2 text-xs text-[#d99a4e] font-mono-tab min-h-[28px]">
              <span>{isAr ? 'الترتيب:' : 'Order:'}</span>
              <span>{order.join(' → ') || '—'}</span>
            </div>
            <div className="flex gap-2">
              {orderPool.map((token) => (
                <button
                  key={token}
                  type="button"
                  disabled={order.includes(token)}
                  onClick={() => {
                    setOrder([...order, token]);
                    setError(false);
                  }}
                  className={`flex-1 py-2.5 border font-mono-tab text-sm cursor-pointer ${
                    order.includes(token)
                      ? 'opacity-40 border-[#c7bca3]/15 cursor-not-allowed'
                      : 'border-[#c7bca3]/35 hover:border-[#d99a4e]'
                  }`}
                >
                  {token}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setOrder([])}
                className="px-3 py-2 border border-[#c7bca3]/20 text-xs text-[#c7bca3] hover:text-[#ece6d8] cursor-pointer"
              >
                {isAr ? 'مسح' : 'Clear'}
              </button>
            </div>
          </div>
        )}

        {error && (
          <p className="text-xs text-[#e06a5c] mb-3">
            {isAr ? 'الإجابة غير صحيحة. راجع الملاحظات أو استخدم التلميح.' : 'Incorrect solution. Review your notes or toggle the hint.'}
          </p>
        )}

        {showHint && (
          <p className="text-xs text-[#d99a4e] mb-3 p-2.5 border border-[#d99a4e]/30 bg-[#1a221c]">
            {puzzle.hint[lang]}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="text-xs text-[#c7bca3] hover:text-[#d99a4e] underline underline-offset-4 cursor-pointer"
          >
            {showHint ? (isAr ? 'إخفاء التلميح' : 'Hide hint') : isAr ? 'تلميح' : 'Hint'}
          </button>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-bold bg-[#d99a4e] text-[#0f1311] hover:bg-[#e5aa62] cursor-pointer"
          >
            {isAr ? 'تأكيد' : 'Submit'}
          </button>
        </div>
      </form>
    </div>
  );
};

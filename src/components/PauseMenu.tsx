import React from 'react';
import { Language } from '../game/types';

interface PauseMenuProps {
  lang: Language;
  hasSave: boolean;
  onResume: () => void;
  onReloadSave: () => void;
  onSaveNow: () => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  lang,
  hasSave,
  onResume,
  onReloadSave,
  onSaveNow,
  onOpenSettings,
  onReturnTitle,
}) => {
  const isAr = lang === 'ar';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.84)' }}
    >
      <div
        className="w-full max-w-sm p-7 border border-[#c7bca3]/25 text-[#ece6d8]"
        style={{ backgroundColor: '#121714' }}
      >
        <h2 className="font-display-ar text-3xl font-bold text-[#f2ece0] mb-6 text-center">
          {isAr ? 'إيقاف مؤقت' : 'Paused'}
        </h2>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 text-sm font-bold bg-[#d99a4e] text-[#0f1311] hover:bg-[#e5aa62] cursor-pointer"
          >
            {isAr ? 'متابعة اللعب' : 'Resume'}
          </button>
          <button
            type="button"
            onClick={onSaveNow}
            className="w-full py-2.5 px-4 text-sm font-semibold border border-[#c7bca3]/25 hover:border-[#d99a4e] cursor-pointer"
          >
            {isAr ? 'حفظ التقدم الآن' : 'Save Checkpoint'}
          </button>
          <button
            type="button"
            disabled={!hasSave}
            onClick={onReloadSave}
            className="w-full py-2.5 px-4 text-sm font-semibold border border-[#c7bca3]/25 hover:border-[#d99a4e] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isAr ? 'إعادة تحميل آخر حفظ' : 'Reload Last Save'}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 px-4 text-sm font-semibold border border-[#c7bca3]/25 hover:border-[#d99a4e] cursor-pointer"
          >
            {isAr ? 'الإعدادات' : 'Settings'}
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 px-4 text-sm text-[#c7bca3] hover:text-[#ece6d8] underline underline-offset-4 mt-1 cursor-pointer"
          >
            {isAr ? 'العودة للقائمة الرئيسية' : 'Return to Title'}
          </button>
        </div>
      </div>
    </div>
  );
};

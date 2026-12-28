import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import type { Language } from '../shared/types.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export function PWAInstallButton({ language }: { language: Language }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="h-8 px-2.5 flex items-center gap-1.5 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">
          {language === 'th' ? 'ติดตั้งแอป' : 'Install App'}
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="h-8 px-2.5 flex items-center gap-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Share className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">
            {language === 'th' ? 'เพิ่มลงหน้าจอโฮม' : 'Add to Home'}
          </span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-xl bg-[#111827] border border-slate-700 p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-slate-100">
                  {language === 'th' ? 'เพิ่มลง iPhone / iPad' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-400 hover:text-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-[13px] text-slate-300 leading-relaxed list-decimal list-inside">
                <li>
                  {language === 'th'
                    ? 'แตะปุ่มแชร์ (Share) บนแถบเมนู Safari'
                    : 'Tap the Share button in Safari toolbar.'}
                </li>
                <li>
                  {language === 'th'
                    ? 'เลื่อนลงแล้วเลือก "เพิ่มไปยังหน้าจอโฮม"'
                    : 'Scroll down and tap "Add to Home Screen".'}
                </li>
                <li>
                  {language === 'th'
                    ? 'แตะ "เพิ่ม" เพื่อใช้งานแบบเต็มหน้าจอเหมือนแอปปกติ'
                    : 'Tap "Add" to launch full-screen like a native app.'}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-9 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold"
              >
                {language === 'th' ? 'เข้าใจแล้ว' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

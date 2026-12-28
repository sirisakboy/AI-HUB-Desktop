import { WifiOff } from 'lucide-react';
import type { Language } from '../shared/types.ts';
import { useOnlineStatus } from '../hooks/usePWAInstall.ts';

export function OfflineIndicator({ language }: { language: Language }) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-md bg-amber-500/95 px-3 py-2 text-xs font-medium text-slate-950 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {language === 'th'
          ? 'โหมดออฟไลน์ — กำลังแสดงข้อมูลที่บันทึกไว้ในเครื่อง'
          : 'Offline mode — using cached local data'}
      </span>
    </div>
  );
}

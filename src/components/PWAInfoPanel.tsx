import { CheckCircle2, Database, Download, Globe, RefreshCw, Smartphone, Wifi, WifiOff } from 'lucide-react';
import type { Language } from '../shared/types.ts';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';
import type { UpdateState } from '../hooks/useAppUpdate.ts';

interface PWAInfoPanelProps {
  language: Language;
  serviceCount: number;
  catalogVersion?: string;
  lastSyncedAt?: string;
  isSyncingCatalog: boolean;
  updateState: UpdateState;
  lastCheckedAt: string | null;
  onCheckUpdate: () => void;
}

export function PWAInfoPanel({
  language,
  serviceCount,
  catalogVersion,
  lastSyncedAt,
  isSyncingCatalog,
  updateState,
  lastCheckedAt,
  onCheckUpdate,
}: PWAInfoPanelProps) {
  const th = language === 'th';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const busy = isSyncingCatalog || updateState === 'checking';

  const updateLabel = () => {
    if (busy) return th ? 'กำลังดึงรายการ AI และตรวจอัปเดต...' : 'Syncing AI catalog & checking updates...';
    if (updateState === 'available') return th ? 'พบเวอร์ชันใหม่ พร้อมอัปเดต' : 'New app version available';
    if (updateState === 'offline') return th ? 'ออฟไลน์ — ใช้ข้อมูลที่บันทึกไว้' : 'Offline — using cached catalog';
    return th ? 'เป็นเวอร์ชันล่าสุดแล้ว' : 'Up to date';
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-slate-100">
          {th ? 'เว็บแอป (PWA) และอัปเดตรายการ AI' : 'Web App (PWA) & Catalog Updates'}
        </h2>
        <p className="mt-1 text-[13px] text-slate-400">
          {th
            ? 'ซิงค์รายชื่อผู้ให้บริการ AI ทั้งหมดจากฐานข้อมูล SilentCoderHere/aihub-config-data โดยเก็บรายการโปรดและลิงก์ที่เพิ่มเองไว้ครบ'
            : 'Syncs the full AI directory from SilentCoderHere/aihub-config-data while keeping your favorites and custom links.'}
        </p>
      </div>

      {/* Status & Update summary */}
      <div className="divide-y divide-slate-800/80 border-y border-slate-800/80 text-[13px]">
        <div className="py-3 flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-slate-400">
            <Database className="w-4 h-4 text-sky-400" />
            {th ? 'รายชื่อ AI ที่ซิงค์แล้ว' : 'Synced AI services'}
          </span>
          <span className="font-mono text-slate-100 tabular-nums">
            {serviceCount} {th ? 'บริการ' : 'services'}
            {catalogVersion ? ` · v${catalogVersion}` : ''}
          </span>
        </div>

        <div className="py-3 flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-slate-400">
            <Globe className="w-4 h-4 text-sky-400" />
            {th ? 'สถานะแอป' : 'App mode'}
          </span>
          <span className="font-medium text-slate-100">
            {isInstalled
              ? th
                ? 'แอปเต็มจอ (Standalone)'
                : 'Installed Standalone App'
              : th
                ? 'เว็บเบราว์เซอร์'
                : 'Web Browser'}
          </span>
        </div>

        <div className="py-3 flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-slate-400">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-emerald-400" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-400" />
            )}
            {th ? 'การเชื่อมต่อ' : 'Connectivity'}
          </span>
          <span className={isOnline ? 'text-emerald-300 font-medium' : 'text-amber-300 font-medium'}>
            {isOnline ? (th ? 'ออนไลน์' : 'Online') : th ? 'ออฟไลน์' : 'Offline'}
          </span>
        </div>

        <div className="py-3 flex items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <span className="block text-slate-400">
              {th ? 'อัปเดตเวอร์ชันและรายการ AI' : 'Updates & catalog sync'}
            </span>
            <span
              className={`block text-xs ${
                updateState === 'available'
                  ? 'text-sky-300 font-medium'
                  : 'text-slate-500'
              }`}
            >
              {updateLabel()}
              {(lastSyncedAt || lastCheckedAt)
                ? ` · ${new Date(lastSyncedAt || lastCheckedAt!).toLocaleString()}`
                : ''}
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCheckUpdate}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
              updateState === 'available'
                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold'
                : 'bg-[#161E2E] hover:bg-slate-800 border border-slate-700 text-slate-200'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>
              {updateState === 'available'
                ? th
                  ? 'อัปเดตเลย'
                  : 'Update Now'
                : th
                  ? 'อัปเดตทั้งหมด'
                  : 'Update All'}
            </span>
          </button>
        </div>
      </div>

      {/* Install action */}
      {isInstalled ? (
        <div className="flex items-center gap-2.5 text-[13px] text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            {th
              ? 'ติดตั้งเว็บแอปเรียบร้อยแล้ว เปิดใช้งานจากไอคอนบนหน้าจอได้เลย'
              : 'Web app is already installed and ready to launch from your home screen.'}
          </span>
        </div>
      ) : isInstallable ? (
        <button
          type="button"
          onClick={install}
          className="inline-flex items-center gap-2 h-10 px-5 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-[13.5px] font-semibold transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>{th ? 'ติดตั้ง AI Hub ลงอุปกรณ์นี้' : 'Install AI Hub on this device'}</span>
        </button>
      ) : null}

      {/* Simple platform guides */}
      <div className="space-y-4">
        <h3 className="text-[13px] font-semibold text-slate-200 flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-slate-400" />
          {th ? 'วิธีเพิ่มลงหน้าจอหลัก (ไม่บังคับ)' : 'Optional: Add to Home Screen / Desktop'}
        </h3>

        <div className="divide-y divide-slate-800/80 border-y border-slate-800/80 text-[13px]">
          <div className="py-3 space-y-1">
            <p className="font-medium text-slate-100">Chrome / Edge (คอมพิวเตอร์)</p>
            <p className="text-slate-400">
              {th
                ? 'คลิกไอคอน "ติดตั้ง" ทางขวาของแถบที่อยู่เว็บ หรือเมนูจุดสามจุด → ติดตั้ง AI Hub'
                : 'Click the Install icon in the address bar, or open menu → Install AI Hub.'}
            </p>
          </div>
          <div className="py-3 space-y-1">
            <p className="font-medium text-slate-100">Android (Chrome)</p>
            <p className="text-slate-400">
              {th
                ? 'แตะเมนูจุดสามจุดมุมขวาบน แล้วเลือก "เพิ่มลงในหน้าจอหลัก" หรือ "ติดตั้งแอป"'
                : 'Tap the three-dot menu and choose "Add to Home screen" or "Install app".'}
            </p>
          </div>
          <div className="py-3 space-y-1">
            <p className="font-medium text-slate-100">
              iPhone / iPad (Safari){isIOS ? ' · อุปกรณ์นี้' : ''}
            </p>
            <p className="text-slate-400">
              {th
                ? 'แตะปุ่มแชร์ (Share) ด้านล่าง แล้วเลือก "เพิ่มไปยังหน้าจอโฮม"'
                : 'Tap the Share button and choose "Add to Home Screen".'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

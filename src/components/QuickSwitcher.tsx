import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DatabaseBackup,
  Globe,
  PanelTop,
  Search,
  Settings2,
  Smartphone,
} from 'lucide-react';
import type { AIService, DrawerTab, Language } from '../shared/types.ts';
import { ServiceIcon } from '../lib/icons.tsx';

interface QuickSwitcherProps {
  open: boolean;
  language: Language;
  services: AIService[];
  onClose: () => void;
  onOpenService: (service: AIService) => void;
  onOpenDrawer: (tab: DrawerTab) => void;
  onToggleLanguage: () => void;
}

interface PaletteItem {
  id: string;
  label: string;
  meta: string;
  isService?: boolean;
  keywords: string;
  renderIcon: () => React.ReactNode;
  run: () => void;
}

export function QuickSwitcher({
  open,
  language,
  services,
  onClose,
  onOpenService,
  onOpenDrawer,
  onToggleLanguage,
}: QuickSwitcherProps) {
  const th = language === 'th';
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const svcItems: PaletteItem[] = services
      .filter((s) => s.isEnabled)
      .sort((a, b) => a.order - b.order)
      .map((svc) => ({
        id: `svc-${svc.id}`,
        label: svc.name,
        meta: svc.url.replace(/^https?:\/\//, ''),
        isService: true,
        keywords: `${svc.name} ${svc.url} ${svc.category} ${svc.descriptionTh} ${svc.descriptionEn}`,
        renderIcon: () => (
          <span style={{ color: svc.accentColor }}>
            <ServiceIcon iconKey={svc.iconKey} className="w-4 h-4" />
          </span>
        ),
        run: () => onOpenService(svc),
      }));

    const actions: PaletteItem[] = [
      {
        id: 'act-services',
        label: th ? 'จัดการบริการ AI / เพิ่มลิงก์' : 'Manage AI Services / Add Link',
        meta: th ? 'จัดการ' : 'Manage',
        keywords: 'add manage custom url reorder favorite',
        renderIcon: () => <Settings2 className="w-4 h-4 text-slate-400" />,
        run: () => onOpenDrawer('services'),
      },
      {
        id: 'act-backup',
        label: th ? 'สำรองและกู้คืนข้อมูล JSON' : 'Backup & Restore JSON',
        meta: 'JSON',
        keywords: 'export import backup restore reset',
        renderIcon: () => <DatabaseBackup className="w-4 h-4 text-slate-400" />,
        run: () => onOpenDrawer('backup'),
      },
      {
        id: 'act-pwa',
        label: th ? 'ติดตั้งเว็บแอป (PWA)' : 'Install Web App (PWA)',
        meta: 'PWA',
        keywords: 'install app offline mobile home screen',
        renderIcon: () => <Smartphone className="w-4 h-4 text-slate-400" />,
        run: () => onOpenDrawer('pwa'),
      },
      {
        id: 'act-lang',
        label: th ? 'Switch Language to English' : 'เปลี่ยนภาษาเป็นภาษาไทย',
        meta: th ? 'ไทย → EN' : 'EN → ไทย',
        keywords: 'language thai english',
        renderIcon: () => <Globe className="w-4 h-4 text-slate-400" />,
        run: onToggleLanguage,
      },
    ];

    return [...svcItems, ...actions];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [services, language]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      const selected = filtered[selectedIndex];
      if (selected.run) {
        e.preventDefault();
        selected.run();
        onClose();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/65 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onKeyDown={handleKeyDown}
        className="w-full max-w-[540px] bg-[#111827] border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 h-12 border-b border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={th ? 'ค้นหาบริการ AI หรือคำสั่ง...' : 'Search AI services or actions...'}
            className="flex-1 bg-transparent text-[14px] text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <kbd className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
            Esc
          </kbd>
        </div>

        <div className="max-h-[340px] overflow-y-auto workbench-scroll py-1.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-400">
              {th ? 'ไม่พบรายการที่ตรงกัน' : 'No matching items'}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === selectedIndex;
              const cls = `w-full px-4 py-2.5 flex items-center justify-between gap-4 text-left transition-colors ${
                selected ? 'bg-sky-500/15 text-slate-100' : 'text-slate-300'
              }`;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={cls}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0">{item.renderIcon()}</span>
                    <span className="text-[13.5px] font-medium truncate">{item.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500 truncate max-w-[200px]">
                    <span className="truncate">{item.meta}</span>
                    {item.isService && <PanelTop className="w-3 h-3 shrink-0" />}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

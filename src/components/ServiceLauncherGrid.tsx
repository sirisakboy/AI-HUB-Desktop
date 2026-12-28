import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, PanelTop, Plus, RefreshCw, Search, Star } from 'lucide-react';
import type { AIService, Language, ServiceCategory } from '../shared/types.ts';
import { ServiceIcon } from '../lib/icons.tsx';
import { isSafeHttpUrl } from '../lib/shortcuts.ts';

interface ServiceLauncherGridProps {
  services: AIService[];
  language: Language;
  catalogVersion?: string;
  isSyncing: boolean;
  hidden?: boolean;
  onSyncCatalog: () => void;
  onToggleFavorite: (serviceId: string) => void;
  onOpenService: (service: AIService) => void;
  onOpenAddService: () => void;
}

type CategoryFilter = 'all' | ServiceCategory;

const PAGE_SIZE = 48;

export function ServiceLauncherGrid({
  services,
  language,
  catalogVersion,
  isSyncing,
  hidden = false,
  onSyncCatalog,
  onToggleFavorite,
  onOpenService,
  onOpenAddService,
}: ServiceLauncherGridProps) {
  const th = language === 'th';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [onlyFree, setOnlyFree] = useState(false);
  const [onlyNoLogin, setOnlyNoLogin] = useState(false);
  const [onlyPrivacy, setOnlyPrivacy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const enabled = useMemo(
    () => services.filter((s) => s.isEnabled).sort((a, b) => a.order - b.order),
    [services]
  );

  const q = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return enabled.filter((s) => {
      if (category !== 'all' && s.category !== category) return false;
      if (onlyFree && s.pricing?.toLowerCase() !== 'free') return false;
      if (onlyNoLogin && s.loginRequired !== false) return false;
      if (onlyPrivacy && s.privacy?.toLowerCase() !== 'friendly') return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.url.toLowerCase().includes(q) ||
        s.descriptionTh.toLowerCase().includes(q) ||
        s.descriptionEn.toLowerCase().includes(q) ||
        (s.bestFor?.some((tag) => tag.toLowerCase().includes(q)) ?? false) ||
        (s.pricing?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [enabled, category, onlyFree, onlyNoLogin, onlyPrivacy, q]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of enabled) {
      counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    }
    return counts;
  }, [enabled]);

  const favorites = filtered.filter((s) => s.isFavorite);
  const others = filtered.filter((s) => !s.isFavorite);
  const visibleOthers = showAll || q ? others : others.slice(0, PAGE_SIZE);
  const hiddenCount = others.length - visibleOthers.length;

  const allTabs: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: th ? 'ทั้งหมด' : 'All' },
    { id: 'chatbot', label: th ? 'แชทบอท' : 'Chatbot' },
    { id: 'research', label: th ? 'ค้นคว้า' : 'Research' },
    { id: 'writing', label: th ? 'เขียนงาน' : 'Writing' },
    { id: 'image', label: th ? 'รูปภาพ' : 'Image' },
    { id: 'video', label: th ? 'วิดีโอ' : 'Video' },
    { id: 'voice', label: th ? 'เสียง' : 'Voice' },
    { id: 'music', label: th ? 'เพลง' : 'Music' },
    { id: 'translator', label: th ? 'แปลภาษา' : 'Translator' },
    { id: 'presentation', label: th ? 'สไลด์' : 'Slides' },
    { id: 'all_in_one', label: th ? 'รวมหลายอย่าง' : 'Many-in-one' },
    { id: 'custom', label: th ? 'กำหนดเอง' : 'Custom' },
  ];
  const tabs = allTabs.filter((tab) => tab.id === 'all' || (categoryCounts.get(tab.id) ?? 0) > 0);

  const handleCopy = async (service: AIService) => {
    try {
      await navigator.clipboard.writeText(service.url);
      setCopiedId(service.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const formatMetaLine = (service: AIService) => {
    const parts: string[] = [];
    if (service.pricing) {
      parts.push(
        service.pricing === 'free'
          ? th
            ? 'ฟรี'
            : 'Free'
          : service.pricing === 'freemium'
            ? th
              ? 'ฟรีมีจำกัด'
              : 'Freemium'
            : service.pricing
      );
    }
    if (service.loginRequired === false) {
      parts.push(th ? 'ไม่ต้องล็อกอิน' : 'No login');
    }
    if (service.privacy === 'friendly') {
      parts.push(th ? 'เน้นส่วนตัว' : 'Privacy');
    }
    return parts.join(' · ');
  };

  const renderCard = (service: AIService) => {
    const safeUrl = isSafeHttpUrl(service.url) ? service.url : '#';
    const desc = th
      ? service.descriptionTh || service.descriptionEn
      : service.descriptionEn || service.descriptionTh;
    const host = service.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const meta = formatMetaLine(service);

    return (
      <article
        key={service.id}
        className="flex flex-col justify-between gap-3.5 p-4 rounded-xl bg-[#111827] border border-slate-800/80 hover:border-slate-600/80 transition-colors"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#0B0F17] border border-slate-800 shrink-0"
                style={{ color: service.accentColor }}
              >
                <ServiceIcon iconKey={service.iconKey} className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14px] font-semibold text-slate-100 truncate">
                  {service.name}
                </h3>
                <p className="font-mono text-[11px] text-slate-500 truncate">{host}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleFavorite(service.id)}
              aria-label={th ? 'ปักหมุดรายการโปรด' : 'Toggle favorite'}
              className={`p-1.5 rounded-md transition-colors shrink-0 ${
                service.isFavorite
                  ? 'text-amber-400 hover:bg-slate-800'
                  : 'text-slate-600 hover:text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Star className={`w-4 h-4 ${service.isFavorite ? 'fill-amber-400' : ''}`} />
            </button>
          </div>

          {meta && <p className="text-[11.5px] text-slate-400 truncate">{meta}</p>}

          {desc && (
            <p className="text-[12px] leading-relaxed text-slate-500 line-clamp-1">{desc}</p>
          )}
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-slate-800/70">
          <button
            type="button"
            onClick={() => onOpenService(service)}
            className="flex-1 h-8 px-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-[12.5px] font-semibold transition-colors whitespace-nowrap"
          >
            <PanelTop className="w-3.5 h-3.5" />
            <span>{th ? 'เปิดในแอป' : 'Open'}</span>
          </button>
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={th ? 'เปิดในแท็บเบราว์เซอร์' : 'Open in browser tab'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-md bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-100 transition-colors shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => handleCopy(service)}
            title={th ? 'คัดลอกลิงก์' : 'Copy link'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-md bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-100 transition-colors shrink-0"
          >
            {copiedId === service.id ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </article>
    );
  };

  return (
    <main
      className={`flex-1 min-h-0 overflow-y-auto workbench-scroll bg-[#0B0F17] ${
        hidden ? 'hidden' : ''
      }`}
    >
      <div className="max-w-[1220px] mx-auto px-5 sm:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-slate-100">
              {th ? 'ศูนย์รวมบริการ AI' : 'AI Hub'}
            </h1>
            <p className="text-[13px] text-slate-400 font-normal">
              <span className="font-mono tabular-nums text-slate-200">{enabled.length}</span>{' '}
              {th ? 'บริการพร้อมใช้งาน' : 'AI services ready'}
              {catalogVersion ? (
                <>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span className="font-mono text-slate-500">v{catalogVersion}</span>
                </>
              ) : null}
              <span className="mx-1.5 text-slate-600">·</span>
              <span>
                {th ? 'ดึงข้อมูลล่าสุดจาก API ของ AI Hub' : 'Synced live from AI Hub directory'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncCatalog}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-md bg-[#161E2E] hover:bg-slate-800 border border-slate-700 text-[13px] font-medium text-slate-100 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>
                {isSyncing
                  ? th
                    ? 'กำลังดึงข้อมูล...'
                    : 'Syncing...'
                  : th
                    ? 'อัปเดตรายการ AI'
                    : 'Sync All AI'}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenAddService}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-md bg-[#161E2E] hover:bg-slate-800 border border-slate-700 text-[13px] font-medium text-slate-100 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-sky-400" />
              <span>{th ? 'เพิ่มลิงก์' : 'Add Link'}</span>
            </button>
          </div>
        </div>

        {/* Search + quick attribute filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:max-w-[360px]">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                th
                  ? `ค้นหาจากทั้งหมด ${enabled.length} บริการ...`
                  : `Search across ${enabled.length} AI services...`
              }
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#111827] border border-slate-800 text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyFree((v) => !v)}
              className={`h-8 px-3 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                onlyFree
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {th ? 'ฟรีเท่านั้น' : 'Free only'}
            </button>
            <button
              type="button"
              onClick={() => setOnlyNoLogin((v) => !v)}
              className={`h-8 px-3 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                onlyNoLogin
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {th ? 'ไม่ต้องล็อกอิน' : 'No login'}
            </button>
            <button
              type="button"
              onClick={() => setOnlyPrivacy((v) => !v)}
              className={`h-8 px-3 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                onlyPrivacy
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {th ? 'เน้นความเป็นส่วนตัว' : 'Privacy friendly'}
            </button>
          </div>
        </div>

        {/* Category tabs */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800/80 overflow-x-auto workbench-scroll">
          {tabs.map((tab) => {
            const count = tab.id === 'all' ? enabled.length : (categoryCounts.get(tab.id) ?? 0);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id);
                  setShowAll(false);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  category === tab.id
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center space-y-3 border border-dashed border-slate-800 rounded-xl">
            <p className="text-sm text-slate-400">
              {th ? 'ไม่พบบริการที่ตรงกับตัวกรอง' : 'No matching services found'}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
                setOnlyFree(false);
                setOnlyNoLogin(false);
                setOnlyPrivacy(false);
              }}
              className="text-xs text-sky-400 hover:text-sky-300 underline underline-offset-2"
            >
              {th ? 'ล้างตัวกรองทั้งหมด' : 'Clear all filters'}
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {favorites.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-medium">{th ? 'รายการโปรด' : 'Favorites'}</span>
                  <span className="font-mono tabular-nums">{favorites.length}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {favorites.map(renderCard)}
                </div>
              </section>
            )}

            {visibleOthers.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-medium">{th ? 'บริการทั้งหมด' : 'All Services'}</span>
                  <span className="font-mono tabular-nums">{others.length}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {visibleOthers.map(renderCard)}
                </div>
                {hiddenCount > 0 && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShowAll(true)}
                      className="h-9 px-5 rounded-md bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors"
                    >
                      {th
                        ? `แสดงทั้งหมดอีก ${hiddenCount} บริการ`
                        : `Show ${hiddenCount} more services`}
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

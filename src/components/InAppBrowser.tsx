import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Star,
  X,
} from 'lucide-react';
import type { AIService, Language } from '../shared/types.ts';
import { ServiceIcon } from '../lib/icons.tsx';
import { isSafeHttpUrl } from '../lib/shortcuts.ts';

interface InAppBrowserProps {
  tabs: AIService[];
  activeTabId: string | null;
  language: Language;
  servicesById: Map<string, AIService>;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onBackToGrid: () => void;
  onToggleFavorite: (id: string) => void;
}

interface EmbedStatus {
  state: 'checking' | 'embeddable' | 'blocked';
  reason?: string;
  headerValue?: string;
  forceIframe?: boolean;
  iframeLoaded?: boolean;
  reloadKey: number;
}

export function InAppBrowser({
  tabs,
  activeTabId,
  language,
  servicesById,
  onSelectTab,
  onCloseTab,
  onBackToGrid,
  onToggleFavorite,
}: InAppBrowserProps) {
  const th = language === 'th';
  const [statuses, setStatuses] = useState<Record<string, EmbedStatus>>({});

  // Check iframe embed compatibility whenever a new tab is added
  useEffect(() => {
    const controllers: AbortController[] = [];

    for (const tab of tabs) {
      if (statuses[tab.id]) continue;

      setStatuses((prev) => ({
        ...prev,
        [tab.id]: { state: 'checking', reloadKey: 0, iframeLoaded: false },
      }));

      const controller = new AbortController();
      controllers.push(controller);

      if (!isSafeHttpUrl(tab.url)) {
        setStatuses((prev) => ({
          ...prev,
          [tab.id]: { state: 'blocked', reason: 'blocked', reloadKey: 0 },
        }));
        continue;
      }

      fetch(`/api/check-embed?url=${encodeURIComponent(tab.url)}`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            result: {
              embeddable: boolean;
              reason?: string;
              headerValue?: string;
            } | null
          ) => {
            if (controller.signal.aborted) return;
            if (!result) {
              setStatuses((prev) => ({
                ...prev,
                [tab.id]: {
                  state: 'embeddable',
                  reason: 'network-error',
                  reloadKey: prev[tab.id]?.reloadKey ?? 0,
                  iframeLoaded: false,
                },
              }));
              return;
            }
            setStatuses((prev) => ({
              ...prev,
              [tab.id]: {
                state: result.embeddable ? 'embeddable' : 'blocked',
                reason: result.reason,
                headerValue: result.headerValue,
                reloadKey: prev[tab.id]?.reloadKey ?? 0,
                iframeLoaded: false,
              },
            }));
          }
        )
        .catch(() => {
          if (controller.signal.aborted) return;
          setStatuses((prev) => ({
            ...prev,
            [tab.id]: {
              state: 'embeddable',
              reason: 'network-error',
              reloadKey: prev[tab.id]?.reloadKey ?? 0,
              iframeLoaded: false,
            },
          }));
        });
    }

    return () => {
      for (const c of controllers) c.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs]);

  // Prune status entries for closed tabs
  useEffect(() => {
    const openIds = new Set(tabs.map((t) => t.id));
    setStatuses((prev) => {
      let changed = false;
      const next: Record<string, EmbedStatus> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (openIds.has(k)) {
          next[k] = v;
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [tabs]);

  const activeService = activeTabId
    ? servicesById.get(activeTabId) ?? tabs.find((t) => t.id === activeTabId) ?? null
    : null;

  const activeSafeUrl = activeService && isSafeHttpUrl(activeService.url) ? activeService.url : '#';

  const handleReload = (id: string) => {
    setStatuses((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: {
          ...current,
          iframeLoaded: false,
          reloadKey: current.reloadKey + 1,
        },
      };
    });
  };

  const handleForceIframe = (id: string) => {
    setStatuses((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: {
          ...current,
          forceIframe: true,
          iframeLoaded: false,
          reloadKey: current.reloadKey + 1,
        },
      };
    });
  };

  const handleIframeLoad = (id: string) => {
    setStatuses((prev) => {
      const current = prev[id];
      if (!current || current.iframeLoaded) return prev;
      return { ...prev, [id]: { ...current, iframeLoaded: true } };
    });
  };

  return (
    <div
      className={`flex-1 min-h-0 flex flex-col bg-[#0B0F17] ${
        activeTabId ? '' : 'hidden'
      }`}
    >
      {/* Slim in-app tab & action toolbar */}
      <div className="h-11 px-2.5 sm:px-4 flex items-center gap-2 bg-[#111827] border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={onBackToGrid}
          className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{th ? 'หน้ารวม AI' : 'All AI'}</span>
        </button>

        {/* Scrollable open tabs strip */}
        <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto workbench-scroll py-1">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                className={`group h-7 max-w-[190px] pl-2 pr-1 flex items-center gap-1.5 rounded-md border text-xs transition-colors shrink-0 ${
                  isActive
                    ? 'bg-[#0B0F17] border-sky-500/50 text-slate-100'
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className="flex items-center gap-1.5 min-w-0 text-left"
                >
                  <span style={{ color: tab.accentColor }} className="shrink-0">
                    <ServiceIcon iconKey={tab.iconKey} className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate font-medium">{tab.name}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  aria-label={th ? `ปิด ${tab.name}` : `Close ${tab.name}`}
                  className="p-0.5 rounded text-slate-500 hover:text-slate-100 hover:bg-slate-700/80 transition-colors shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Active tab actions */}
        {activeService && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(activeService.id)}
              title={th ? 'รายการโปรด' : 'Toggle favorite'}
              className={`h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 transition-colors ${
                activeService.isFavorite ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${activeService.isFavorite ? 'fill-amber-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => handleReload(activeService.id)}
              title={th ? 'โหลดหน้านี้ใหม่' : 'Reload'}
              className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <a
              href={activeSafeUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={th ? 'เปิดในแท็บเบราว์เซอร์' : 'Open in browser tab'}
              className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 text-xs font-medium text-slate-300 hover:text-slate-100 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{th ? 'เปิดแท็บใหม่' : 'Browser'}</span>
            </a>
          </div>
        )}
      </div>

      {/* Mounted tab viewports (kept alive while switching tabs) */}
      <div className="relative flex-1 min-h-0 bg-[#0B0F17]">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const status = statuses[tab.id] ?? { state: 'checking', reloadKey: 0 };
          const safeUrl = isSafeHttpUrl(tab.url) ? tab.url : '';
          const shouldRenderIframe =
            safeUrl !== '' && (status.state === 'embeddable' || status.forceIframe);
          const host = tab.url.replace(/^https?:\/\//, '').replace(/\/$/, '');

          return (
            <div
              key={tab.id}
              className={`absolute inset-0 flex flex-col ${isActive ? '' : 'hidden'}`}
            >
              {status.state === 'checking' && !status.forceIframe ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
                  <Loader2 className="w-6 h-6 text-sky-400 animate-spin" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-200">
                      {th ? `กำลังเปิด ${tab.name} ในแอป...` : `Opening ${tab.name} in app...`}
                    </p>
                    <p className="font-mono text-xs text-slate-500">{host}</p>
                  </div>
                </div>
              ) : shouldRenderIframe ? (
                <>
                  {!status.iframeLoaded && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[#0B0F17]/95 pointer-events-none">
                      <Loader2 className="w-5 h-5 text-sky-400 animate-spin" />
                      <p className="text-xs text-slate-400">
                        {th ? `กำลังโหลด ${tab.name}...` : `Loading ${tab.name}...`}
                      </p>
                    </div>
                  )}
                  <iframe
                    key={`${tab.id}-${status.reloadKey}`}
                    src={safeUrl}
                    title={tab.name}
                    onLoad={() => handleIframeLoad(tab.id)}
                    referrerPolicy="no-referrer-when-downgrade"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
                    allow="camera; microphone; autoplay; speaker-selection; display-capture; clipboard-read; clipboard-write; fullscreen"
                    className="flex-1 w-full h-full border-0 bg-white"
                  />
                  <div className="h-8 px-3 flex items-center justify-between gap-3 bg-[#111827] border-t border-slate-800/80 text-[11.5px] text-slate-400 shrink-0">
                    <span className="truncate font-mono text-slate-500">{host}</span>
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
                    >
                      <span>
                        {th
                          ? 'หน้าจอขาวหรือล็อกอินไม่ได้? เปิดแท็บใหม่'
                          : 'Blank or login blocked? Open externally'}
                      </span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center p-6">
                  <div className="max-w-md w-full p-6 rounded-xl bg-[#111827] border border-slate-800 text-center space-y-4">
                    <div
                      className="w-12 h-12 mx-auto rounded-xl flex items-center justify-center bg-[#0B0F17] border border-slate-800"
                      style={{ color: tab.accentColor }}
                    >
                      <ServiceIcon iconKey={tab.iconKey} className="w-5 h-5" />
                    </div>

                    <div className="space-y-1.5">
                      <h2 className="text-base font-semibold text-slate-100">{tab.name}</h2>
                      <p className="text-[13px] leading-relaxed text-slate-400">
                        {th
                          ? `เว็บไซต์ ${host} ไม่อนุญาตให้แสดงผลภายในหน้าเว็บแอปอื่นตามนโยบายความปลอดภัยของผู้ให้บริการ`
                          : `${host} does not allow embedding inside another web app due to its security policy.`}
                      </p>
                      {status.headerValue && (
                        <p className="inline-flex items-center gap-1.5 pt-1 font-mono text-[11px] text-slate-500 break-all">
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
                          <span>{status.headerValue}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:w-auto h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-[13px] font-semibold transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>{th ? 'เปิดในแท็บใหม่' : 'Open in New Tab'}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleForceIframe(tab.id)}
                        className="w-full sm:w-auto h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 text-[13px] font-medium text-slate-200 transition-colors whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{th ? 'ลองเปิดในแอป' : 'Try in app'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

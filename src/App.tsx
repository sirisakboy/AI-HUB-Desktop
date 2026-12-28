import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DatabaseBackup, Languages, PanelTop, RefreshCw, Search, Settings2, Smartphone, X } from 'lucide-react';
import type { AIService, CatalogResponse, DrawerTab, HubData } from './shared/types.ts';
import { createDefaultHubData } from './shared/defaults.ts';
import {
  loadHubData,
  mergeCatalogIntoHubData,
  sanitizeHubData,
  saveHubData,
} from './lib/storage.ts';
import { fetchRemoteCatalogDirect } from './lib/catalog.ts';
import { formatShortcut } from './lib/shortcuts.ts';
import { ServiceLauncherGrid } from './components/ServiceLauncherGrid.tsx';
import { ServiceManagerPanel } from './components/ServiceManagerPanel.tsx';
import { BackupPanel } from './components/BackupPanel.tsx';
import { PWAInfoPanel } from './components/PWAInfoPanel.tsx';
import { QuickSwitcher } from './components/QuickSwitcher.tsx';
import { InAppBrowser } from './components/InAppBrowser.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { useAppUpdate } from './hooks/useAppUpdate.ts';

export default function App() {
  const [data, setData] = useState<HubData>(() => loadHubData());
  const [drawer, setDrawer] = useState<DrawerTab | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [openTabs, setOpenTabs] = useState<AIService[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [isSyncingCatalog, setIsSyncingCatalog] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const autoSyncedRef = useRef(false);
  const dataRef = useRef(data);
  const appUpdate = useAppUpdate();

  const servicesById = useMemo(
    () => new Map(data.services.map((s) => [s.id, s])),
    [data.services]
  );

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const th = data.language === 'th';

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const updateData = useCallback((updater: (prev: HubData) => HubData) => {
    setData((prev) => saveHubData(updater(prev)));
  }, []);

  const syncCatalog = useCallback(
    async (forceRefresh = false, silent = false) => {
      setIsSyncingCatalog(true);
      try {
        let catalog: CatalogResponse | null = null;
        try {
          const res = await fetch(
            forceRefresh ? '/api/catalog?refresh=1' : '/api/catalog',
            { cache: 'no-store' }
          );
          if (res.ok) {
            catalog = (await res.json()) as CatalogResponse;
          }
        } catch {
          // Fallback to direct GitHub fetch when offline/serverless
        }

        if (!catalog) {
          catalog = await fetchRemoteCatalogDirect();
        }

        const result = mergeCatalogIntoHubData(dataRef.current, catalog);
        dataRef.current = result.data;
        setData(result.data);

        if (!silent) {
          const total = result.data.services.length;
          const added = result.addedCount;
          showToast(
            th
              ? `อัปเดตแล้ว · ทั้งหมด ${total} บริการ${added > 0 ? ` (เพิ่มใหม่ ${added})` : ''}`
              : `Synced ${total} AI services${added > 0 ? ` (+${added} new)` : ''}`
          );
        }
        return true;
      } catch {
        if (!silent) {
          showToast(
            th
              ? 'ไม่สามารถดึงรายการล่าสุดได้ ใช้ข้อมูลที่บันทึกไว้'
              : 'Could not reach catalog API — using cached list'
          );
        }
        return false;
      } finally {
        setIsSyncingCatalog(false);
      }
    },
    [showToast, th]
  );

  // Automatically pull the full 160+ AI catalog on first visit
  useEffect(() => {
    if (autoSyncedRef.current) return;
    autoSyncedRef.current = true;
    const isStarterList = !data.lastSyncedAt || data.services.length < 20;
    syncCatalog(false, !isStarterList);
  }, [data.lastSyncedAt, data.services.length, syncCatalog]);

  const handleUpdateClick = async () => {
    if (appUpdate.state === 'available') {
      showToast(th ? 'กำลังอัปเดตแอป...' : 'Updating app...');
      await appUpdate.applyUpdate();
      return;
    }
    await Promise.all([syncCatalog(true, false), appUpdate.checkForUpdate()]);
  };

  // Global Ctrl/Cmd+K shortcut and Esc to close drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen((prev) => !prev);
      } else if (e.key === 'Escape' && drawer && !quickOpen) {
        setDrawer(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawer, quickOpen]);

  const handleToggleFavorite = (serviceId: string) => {
    updateData((prev) => ({
      ...prev,
      services: prev.services.map((s) =>
        s.id === serviceId ? { ...s, isFavorite: !s.isFavorite } : s
      ),
    }));
  };

  const handleAddService = (payload: Omit<AIService, 'id' | 'order'>) => {
    updateData((prev) => ({
      ...prev,
      services: [
        { ...payload, id: `custom-${Date.now()}`, order: 0 },
        ...prev.services.map((s, idx) => ({ ...s, order: idx + 1 })),
      ],
    }));
    showToast(th ? 'เพิ่มบริการแล้ว' : 'Service added');
  };

  const handleUpdateService = (id: string, patch: Partial<AIService>) => {
    updateData((prev) => ({
      ...prev,
      services: prev.services.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleOpenService = useCallback((service: AIService) => {
    setOpenTabs((prev) => (prev.some((t) => t.id === service.id) ? prev : [...prev, service]));
    setActiveTabId(service.id);
    setDrawer(null);
  }, []);

  const handleCloseTab = useCallback((id: string) => {
    setOpenTabs((prev) => {
      const idx = prev.findIndex((t) => t.id === id);
      const next = prev.filter((t) => t.id !== id);
      setActiveTabId((cur) => {
        if (cur !== id) return cur;
        if (next.length === 0) return null;
        return next[Math.max(0, idx - 1)].id;
      });
      return next;
    });
  }, []);

  const handleDeleteService = (id: string) => {
    handleCloseTab(id);
    updateData((prev) => ({
      ...prev,
      services: prev.services
        .filter((s) => s.id !== id)
        .map((s, idx) => ({ ...s, order: idx })),
    }));
    showToast(th ? 'ลบบริการแล้ว' : 'Service deleted');
  };

  const handleReorder = (orderedIds: string[]) => {
    updateData((prev) => {
      const map = new Map(prev.services.map((s) => [s.id, s]));
      const next: AIService[] = [];
      for (const id of orderedIds) {
        const found = map.get(id);
        if (found) {
          next.push(found);
          map.delete(id);
        }
      }
      for (const rest of map.values()) next.push(rest);
      return { ...prev, services: next.map((s, idx) => ({ ...s, order: idx })) };
    });
  };

  const handleImport = (parsed: unknown, mode: 'replace' | 'merge') => {
    const incoming = sanitizeHubData(parsed);
    if (mode === 'replace') {
      setData(saveHubData(incoming));
    } else {
      updateData((prev) => {
        const seen = new Set(prev.services.map((s) => s.url.toLowerCase()));
        const merged = [...prev.services];
        for (const svc of incoming.services) {
          if (!seen.has(svc.url.toLowerCase())) {
            merged.push({ ...svc, order: merged.length });
            seen.add(svc.url.toLowerCase());
          }
        }
        return { ...prev, services: merged };
      });
    }
    showToast(th ? 'กู้คืนข้อมูลเรียบร้อย' : 'Backup restored');
  };

  const handleReset = () => {
    const fresh = saveHubData(createDefaultHubData());
    dataRef.current = fresh;
    setData(fresh);
    syncCatalog(true, false);
  };

  const handleToggleLanguage = () => {
    const nextLang = data.language === 'th' ? 'en' : 'th';
    updateData((prev) => ({ ...prev, language: nextLang }));
    showToast(nextLang === 'th' ? 'เปลี่ยนภาษาเป็นไทยแล้ว' : 'Switched to English');
  };

  const drawerTitle = () => {
    if (drawer === 'services') return th ? 'จัดการบริการ' : 'Services';
    if (drawer === 'backup') return th ? 'สำรองข้อมูล' : 'Backup';
    if (drawer === 'pwa') return th ? 'ติดตั้งแอปและอัปเดต' : 'App & Updates';
    return '';
  };

  const isBusyUpdating = isSyncingCatalog || appUpdate.state === 'checking';

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-[#0B0F17] text-slate-100">
      <header className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4 bg-[#111827] border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTabId(null)}
          className="text-[15px] font-semibold tracking-tight text-slate-100 hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
        >
          AI Hub
        </button>

        <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-slate-400">
          <button
            type="button"
            onClick={() => setDrawer('services')}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            {th ? 'จัดการบริการ' : 'Services'}
          </button>
          <button
            type="button"
            onClick={() => setDrawer('backup')}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            {th ? 'สำรองข้อมูล' : 'Backup'}
          </button>
          <button
            type="button"
            onClick={() => setDrawer('pwa')}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            {th ? 'ติดตั้งแอป' : 'Install App'}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {openTabs.length > 0 && !activeTabId && (
            <button
              type="button"
              onClick={() => setActiveTabId(openTabs[openTabs.length - 1].id)}
              className="h-8 px-2.5 flex items-center gap-1.5 rounded-md bg-sky-500/15 border border-sky-500/40 hover:bg-sky-500/25 text-xs font-medium text-sky-300 transition-colors whitespace-nowrap shrink-0"
            >
              <PanelTop className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{openTabs.length}</span>
              <span className="hidden sm:inline">{th ? 'เปิดอยู่' : 'Open'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="h-8 px-2.5 flex items-center gap-2 rounded-md bg-[#0B0F17] border border-slate-800 hover:border-slate-600 text-xs text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{th ? 'ค้นหาด่วน' : 'Search'}</span>
            <kbd className="hidden lg:inline font-mono text-[10px] text-slate-500">
              {formatShortcut('Mod+K')}
            </kbd>
          </button>

          <button
            type="button"
            onClick={handleUpdateClick}
            disabled={isBusyUpdating}
            title={th ? 'อัปเดตรายการ AI ทั้งหมดและตรวจอัปเดตแอป' : 'Sync all AI providers & check updates'}
            className={`h-8 px-2.5 flex items-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
              appUpdate.state === 'available'
                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold'
                : 'bg-[#0B0F17] border border-slate-800 hover:border-slate-600 text-slate-300 hover:text-slate-100'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isBusyUpdating ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {isBusyUpdating
                ? th
                  ? 'กำลังอัปเดต...'
                  : 'Updating...'
                : appUpdate.state === 'available'
                  ? th
                    ? 'อัปเดตเลย'
                    : 'Update Now'
                  : th
                    ? 'อัปเดต'
                    : 'Update'}
            </span>
          </button>

          <PWAInstallButton language={data.language} />

          <button
            type="button"
            onClick={handleToggleLanguage}
            className="h-8 px-2.5 flex items-center gap-1.5 rounded-md bg-[#0B0F17] border border-slate-800 hover:border-slate-600 text-xs font-medium text-slate-300 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5 text-slate-400" />
            <span>{th ? 'EN' : 'ไทย'}</span>
          </button>
        </div>
      </header>

      <ServiceLauncherGrid
        services={data.services}
        language={data.language}
        catalogVersion={data.catalogVersion}
        isSyncing={isSyncingCatalog}
        hidden={Boolean(activeTabId)}
        onSyncCatalog={() => syncCatalog(true, false)}
        onToggleFavorite={handleToggleFavorite}
        onOpenService={handleOpenService}
        onOpenAddService={() => setDrawer('services')}
      />

      <InAppBrowser
        tabs={openTabs}
        activeTabId={activeTabId}
        language={data.language}
        servicesById={servicesById}
        onSelectTab={setActiveTabId}
        onCloseTab={handleCloseTab}
        onBackToGrid={() => setActiveTabId(null)}
        onToggleFavorite={handleToggleFavorite}
      />

      <footer className="md:hidden h-12 px-3 flex items-center justify-around bg-[#111827] border-t border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => setDrawer('services')}
          className="flex items-center gap-1.5 text-xs text-slate-300 py-1.5 px-2.5"
        >
          <Settings2 className="w-4 h-4" />
          <span>{th ? 'จัดการ' : 'Services'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDrawer('backup')}
          className="flex items-center gap-1.5 text-xs text-slate-300 py-1.5 px-2.5"
        >
          <DatabaseBackup className="w-4 h-4" />
          <span>{th ? 'สำรอง' : 'Backup'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDrawer('pwa')}
          className="flex items-center gap-1.5 text-xs text-slate-300 py-1.5 px-2.5"
        >
          <Smartphone className="w-4 h-4" />
          <span>{th ? 'แอป' : 'PWA'}</span>
        </button>
      </footer>

      {drawer && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/55 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDrawer(null);
          }}
        >
          <aside className="w-full max-w-[600px] h-full bg-[#111827] border-l border-slate-800 shadow-2xl flex flex-col">
            <div className="h-12 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
              <span className="text-[13.5px] font-semibold text-slate-200">{drawerTitle()}</span>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                aria-label={th ? 'ปิด' : 'Close'}
                className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto workbench-scroll p-6">
              {drawer === 'services' && (
                <ServiceManagerPanel
                  services={data.services}
                  language={data.language}
                  onAdd={handleAddService}
                  onUpdate={handleUpdateService}
                  onDelete={handleDeleteService}
                  onReorder={handleReorder}
                />
              )}
              {drawer === 'backup' && (
                <BackupPanel
                  data={data}
                  language={data.language}
                  onImport={handleImport}
                  onReset={handleReset}
                />
              )}
              {drawer === 'pwa' && (
                <PWAInfoPanel
                  language={data.language}
                  serviceCount={data.services.length}
                  catalogVersion={data.catalogVersion}
                  lastSyncedAt={data.lastSyncedAt}
                  isSyncingCatalog={isSyncingCatalog}
                  updateState={appUpdate.state}
                  lastCheckedAt={appUpdate.lastCheckedAt}
                  onCheckUpdate={handleUpdateClick}
                />
              )}
            </div>
          </aside>
        </div>
      )}

      <QuickSwitcher
        open={quickOpen}
        language={data.language}
        services={data.services}
        onClose={() => setQuickOpen(false)}
        onOpenService={handleOpenService}
        onOpenDrawer={(tab) => setDrawer(tab)}
        onToggleLanguage={handleToggleLanguage}
      />

      <OfflineIndicator language={data.language} />

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-md text-xs font-medium shadow-lg border bg-[#161E2E] border-slate-700 text-slate-100"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

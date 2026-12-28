import { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Search, Star, Trash2 } from 'lucide-react';
import type { AIService, Language, ServiceCategory } from '../shared/types.ts';
import { ICON_OPTIONS, ServiceIcon } from '../lib/icons.tsx';
import { normalizeSafeUrl } from '../lib/storage.ts';

interface ServiceManagerPanelProps {
  services: AIService[];
  language: Language;
  onAdd: (service: Omit<AIService, 'id' | 'order'>) => void;
  onUpdate: (id: string, patch: Partial<AIService>) => void;
  onDelete: (id: string) => void;
  onReorder: (orderedIds: string[]) => void;
}

const ACCENT_CHOICES = ['#38bdf8', '#10b981', '#f59e0b', '#a78bfa', '#fb923c', '#f43f5e'];

export function ServiceManagerPanel({
  services,
  language,
  onAdd,
  onUpdate,
  onDelete,
  onReorder,
}: ServiceManagerPanelProps) {
  const th = language === 'th';
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('custom');
  const [desc, setDesc] = useState('');
  const [iconKey, setIconKey] = useState('globe');
  const [accentColor, setAccentColor] = useState('#38bdf8');
  const [filterText, setFilterText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sorted = [...services].sort((a, b) => a.order - b.order);
  const visible = filterText.trim()
    ? sorted.filter(
        (s) =>
          s.name.toLowerCase().includes(filterText.trim().toLowerCase()) ||
          s.url.toLowerCase().includes(filterText.trim().toLowerCase())
      )
    : sorted;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError(th ? 'กรุณากรอกชื่อบริการ' : 'Please enter a service name');
      return;
    }
    const safeUrl = normalizeSafeUrl(url);
    if (!safeUrl) {
      setError(th ? 'กรุณากรอก URL ที่ถูกต้อง (https://...)' : 'Please enter a valid http/https URL');
      return;
    }
    onAdd({
      name: name.trim(),
      url: safeUrl,
      category,
      descriptionTh: desc.trim(),
      descriptionEn: desc.trim(),
      iconKey,
      accentColor,
      isFavorite: true,
      isEnabled: true,
      isCustom: true,
    });
    setName('');
    setUrl('');
    setDesc('');
  };

  const moveItem = (serviceId: string, delta: -1 | 1) => {
    const index = sorted.findIndex((s) => s.id === serviceId);
    const nextIdx = index + delta;
    if (index === -1 || nextIdx < 0 || nextIdx >= sorted.length) return;
    const ids = sorted.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIdx, 0, moved);
    onReorder(ids);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-slate-100">
          {th ? 'จัดการบริการ AI' : 'Manage Services'}
        </h2>
        <p className="mt-1 text-[13px] text-slate-400">
          {th
            ? 'เพิ่มลิงก์ AI กำหนดเอง จัดลำดับ ปักหมุดรายการโปรด และซ่อน/แสดงได้ตามต้องการ'
            : 'Add custom AI links, reorder items, pin favorites, or toggle visibility.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 pb-6 border-b border-slate-800/80">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-400">
              {th ? 'ชื่อบริการ' : 'Name'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={th ? 'เช่น OpenWebUI' : 'e.g. OpenWebUI'}
              className="w-full h-9 px-3 bg-[#0B0F17] border border-slate-800 rounded-md text-[13px] text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-400">URL</label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full h-9 px-3 bg-[#0B0F17] border border-slate-800 rounded-md font-mono text-[12.5px] text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-400">
              {th ? 'หมวดหมู่' : 'Category'}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ServiceCategory)}
              className="w-full h-9 px-3 bg-[#0B0F17] border border-slate-800 rounded-md text-[13px] text-slate-100 focus:outline-none focus:border-sky-500"
            >
              <option value="custom">{th ? 'กำหนดเอง' : 'Custom'}</option>
              <option value="chatbot">{th ? 'แชทบอท' : 'Chatbot'}</option>
              <option value="research">{th ? 'ค้นคว้า' : 'Research'}</option>
              <option value="writing">{th ? 'เขียนงาน' : 'Writing'}</option>
              <option value="image">{th ? 'รูปภาพ' : 'Image'}</option>
              <option value="video">{th ? 'วิดีโอ' : 'Video'}</option>
              <option value="voice">{th ? 'เสียง' : 'Voice'}</option>
              <option value="music">{th ? 'เพลง' : 'Music'}</option>
              <option value="translator">{th ? 'แปลภาษา' : 'Translator'}</option>
              <option value="presentation">{th ? 'สไลด์' : 'Presentation'}</option>
              <option value="all_in_one">{th ? 'รวมหลายอย่าง' : 'Many-in-one'}</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-400">
              {th ? 'คำอธิบายสั้น (ไม่บังคับ)' : 'Short note (optional)'}
            </label>
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={th ? 'ใช้สำหรับงาน...' : 'Optional note'}
              className="w-full h-9 px-3 bg-[#0B0F17] border border-slate-800 rounded-md text-[13px] text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1">
              {ICON_OPTIONS.slice(0, 7).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setIconKey(opt.key)}
                  title={opt.label}
                  className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                    iconKey === opt.key
                      ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/60'
                      : 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <ServiceIcon iconKey={opt.key} className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {ACCENT_CHOICES.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setAccentColor(color)}
                  aria-label={color}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    accentColor === color ? 'ring-2 ring-slate-200 scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{th ? 'เพิ่มบริการ' : 'Add Service'}</span>
          </button>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}
      </form>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {visible.length} / {services.length} {th ? 'บริการ' : 'items'}
          </span>
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={th ? 'กรองรายการ...' : 'Filter list...'}
              className="w-full h-8 pl-8 pr-2.5 bg-[#0B0F17] border border-slate-800 rounded text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-800/80 border-y border-slate-800/80">
          {visible.map((service) => {
            const globalIndex = sorted.findIndex((s) => s.id === service.id);
            return (
              <div
                key={service.id}
                className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-800/25 px-1 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className="w-8 h-8 rounded-md flex items-center justify-center bg-[#0B0F17] border border-slate-800 shrink-0"
                    style={{ color: service.accentColor }}
                  >
                    <ServiceIcon iconKey={service.iconKey} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[13.5px] font-medium truncate ${
                          service.isEnabled ? 'text-slate-100' : 'text-slate-500 line-through'
                        }`}
                      >
                        {service.name}
                      </span>
                      {service.isCustom && (
                        <span className="text-[11px] text-sky-400 shrink-0">
                          {th ? 'กำหนดเอง' : 'Custom'}
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11.5px] text-slate-500 truncate">{service.url}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveItem(service.id, -1)}
                    disabled={globalIndex === 0}
                    title={th ? 'เลื่อนขึ้น' : 'Move up'}
                    className="p-1.5 rounded text-slate-500 hover:text-slate-100 hover:bg-slate-800 disabled:opacity-25"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(service.id, 1)}
                    disabled={globalIndex === sorted.length - 1}
                    title={th ? 'เลื่อนลง' : 'Move down'}
                    className="p-1.5 rounded text-slate-500 hover:text-slate-100 hover:bg-slate-800 disabled:opacity-25"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdate(service.id, { isFavorite: !service.isFavorite })}
                    title={th ? 'รายการโปรด' : 'Favorite'}
                    className={`p-1.5 rounded transition-colors ${
                      service.isFavorite
                        ? 'text-amber-400 hover:bg-slate-800'
                        : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${service.isFavorite ? 'fill-amber-400' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdate(service.id, { isEnabled: !service.isEnabled })}
                    title={service.isEnabled ? (th ? 'แสดงอยู่' : 'Visible') : th ? 'ซ่อนอยู่' : 'Hidden'}
                    className={`p-1.5 rounded transition-colors ${
                      service.isEnabled
                        ? 'text-emerald-400 hover:bg-slate-800'
                        : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {service.isEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  {confirmDeleteId === service.id ? (
                    <div className="flex items-center gap-1 ml-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(service.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 text-[11px] font-medium bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 rounded whitespace-nowrap"
                      >
                        {th ? 'ยืนยัน' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200"
                      >
                        {th ? 'ยกเลิก' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={services.length <= 1}
                      onClick={() => setConfirmDeleteId(service.id)}
                      title={th ? 'ลบ' : 'Delete'}
                      className="p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 disabled:opacity-25"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

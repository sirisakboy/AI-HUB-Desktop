import { useRef, useState } from 'react';
import { Check, Copy, Download, RotateCcw, Upload } from 'lucide-react';
import type { HubData, Language } from '../shared/types.ts';
import { exportHubJson } from '../lib/storage.ts';

interface BackupPanelProps {
  data: HubData;
  language: Language;
  onImport: (parsed: unknown, mode: 'replace' | 'merge') => void;
  onReset: () => void;
}

export function BackupPanel({ data, language, onImport, onReset }: BackupPanelProps) {
  const th = language === 'th';
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<'replace' | 'merge'>('replace');
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [parsedObj, setParsedObj] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const validateText = (text: string) => {
    setError(null);
    setPreviewCount(null);
    setParsedObj(null);
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.services)) {
        setError(th ? 'รูปแบบไฟล์ JSON ไม่ถูกต้อง' : 'Invalid backup JSON format');
        return;
      }
      setParsedObj(parsed);
      setPreviewCount(parsed.services.length);
    } catch {
      setError(th ? 'รูปแบบไฟล์ JSON ไม่ถูกต้อง' : 'Invalid backup JSON format');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawText(text);
      validateText(text);
    };
    reader.readAsText(file);
  };

  const handleRestore = () => {
    if (!parsedObj) return;
    onImport(parsedObj, mode);
    setRawText('');
    setParsedObj(null);
    setPreviewCount(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-slate-100">
          {th ? 'สำรองและกู้คืนข้อมูล' : 'Backup & Restore'}
        </h2>
        <p className="mt-1 text-[13px] text-slate-400">
          {th
            ? 'ข้อมูลทั้งหมดถูกบันทึกไว้ในเบราว์เซอร์ของคุณ สามารถส่งออกเป็นไฟล์ JSON เพื่อย้ายเครื่องได้'
            : 'All links are saved locally in your browser. Export as JSON anytime to move devices.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 pb-6 border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => exportHubJson(data)}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-[13px] font-semibold transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>{th ? 'ดาวน์โหลดไฟล์ JSON' : 'Download JSON'}</span>
        </button>
        <button
          type="button"
          onClick={handleCopyJson}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-md bg-[#161E2E] hover:bg-slate-800 border border-slate-700 text-slate-200 text-[13px] font-medium whitespace-nowrap"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? (th ? 'คัดลอกแล้ว' : 'Copied') : th ? 'คัดลอก JSON' : 'Copy JSON'}</span>
        </button>
      </div>

      <div className="space-y-4 pb-6 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[13px] font-semibold text-slate-200">
            {th ? 'นำเข้าข้อมูลจาก JSON' : 'Restore from JSON'}
          </h3>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-slate-700 hover:border-slate-500 text-xs text-slate-300 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{th ? 'เลือกไฟล์ .json' : 'Choose .json file'}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          rows={7}
          spellCheck={false}
          placeholder={th ? 'วางข้อมูล JSON ที่นี่...' : 'Paste backup JSON here...'}
          className="w-full p-3 bg-[#0B0F17] border border-slate-800 rounded-md font-mono text-[12px] text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 workbench-scroll"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-0.5 bg-[#0B0F17] border border-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setMode('replace')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                mode === 'replace' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {th ? 'แทนที่ทั้งหมด' : 'Replace all'}
            </button>
            <button
              type="button"
              onClick={() => setMode('merge')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                mode === 'merge' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {th ? 'รวมกับของเดิม' : 'Merge'}
            </button>
          </div>

          <button
            type="button"
            disabled={!rawText.trim()}
            onClick={() => validateText(rawText)}
            className="h-8 px-3.5 rounded-md bg-[#161E2E] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 disabled:opacity-40 whitespace-nowrap"
          >
            {th ? 'ตรวจสอบไฟล์' : 'Check JSON'}
          </button>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        {previewCount !== null && (
          <div className="p-4 rounded-md bg-[#0B0F17] border border-slate-700/80 flex items-center justify-between gap-4">
            <p className="text-xs text-slate-300">
              {th
                ? `พร้อมนำเข้า ${previewCount} บริการ (${mode === 'replace' ? 'แทนที่ทั้งหมด' : 'รวมกับของเดิม'})`
                : `Ready to restore ${previewCount} services (${mode})`}
            </p>
            <button
              type="button"
              onClick={handleRestore}
              className="h-8 px-4 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold shrink-0"
            >
              {th ? 'ยืนยันนำเข้า' : 'Restore'}
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold text-slate-200">
          {th ? 'รีเซ็ตกลับค่าเริ่มต้น' : 'Reset Defaults'}
        </h3>
        <p className="text-[12.5px] text-slate-400">
          {th
            ? 'คืนค่ารายการบริการ AI เริ่มต้นทั้งหมด'
            : 'Restore the default built-in AI services list.'}
        </p>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onReset();
                setConfirmReset(false);
              }}
              className="h-8 px-3.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 text-xs font-semibold"
            >
              {th ? 'ยืนยันรีเซ็ต' : 'Confirm Reset'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="h-8 px-3 text-xs text-slate-400 hover:text-slate-200"
            >
              {th ? 'ยกเลิก' : 'Cancel'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-slate-700 hover:border-rose-500/50 text-xs text-slate-300 hover:text-rose-300 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{th ? 'รีเซ็ตข้อมูล' : 'Reset'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
}

export function formatShortcut(keys: string): string {
  const mac = isMacPlatform();
  return keys
    .split('+')
    .map((part) => {
      if (part === 'Mod') return mac ? '⌘' : 'Ctrl';
      if (part === 'Shift') return mac ? '⇧' : 'Shift';
      if (part === 'Alt') return mac ? '⌥' : 'Alt';
      if (part === '\\') return '\\';
      return part.toUpperCase();
    })
    .join(mac ? ' ' : '+');
}

export function eventToShortcutString(e: KeyboardEvent): string | null {
  const ignored = new Set(['Control', 'Meta', 'Shift', 'Alt']);
  if (ignored.has(e.key)) return null;

  const parts: string[] = [];
  if (e.metaKey || e.ctrlKey) parts.push('Mod');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  let key = e.key;
  if (key.length === 1) {
    key = key.toUpperCase();
  } else if (key === ' ') {
    key = 'Space';
  }
  if (key === '\\') key = '\\';
  parts.push(key);
  return parts.join('+');
}

export function matchesShortcut(e: KeyboardEvent, binding: string): boolean {
  const tokens = binding.split('+').map((t) => t.trim());
  const needsMod = tokens.includes('Mod');
  const needsShift = tokens.includes('Shift');
  const needsAlt = tokens.includes('Alt');
  const mainKey = tokens.find((t) => t !== 'Mod' && t !== 'Shift' && t !== 'Alt');

  if (!mainKey) return false;
  const hasMod = e.metaKey || e.ctrlKey;
  if (hasMod !== needsMod) return false;
  if (e.shiftKey !== needsShift) return false;
  if (e.altKey !== needsAlt) return false;

  const pressed = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  const target = mainKey.length === 1 ? mainKey.toUpperCase() : mainKey;
  return pressed === target;
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

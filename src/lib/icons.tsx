import {
  Box,
  Code2,
  Cpu,
  Globe,
  Layers,
  LayoutGrid,
  MessageSquare,
  Orbit,
  Radar,
  Search,
  Terminal,
} from 'lucide-react';

export function ServiceIcon({
  iconKey,
  className = 'w-4 h-4',
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case 'message-square':
      return <MessageSquare className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'orbit':
      return <Orbit className={className} />;
    case 'search':
      return <Search className={className} />;
    case 'terminal':
      return <Terminal className={className} />;
    case 'radar':
      return <Radar className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'box':
      return <Box className={className} />;
    case 'grid':
      return <LayoutGrid className={className} />;
    case 'code':
      return <Code2 className={className} />;
    default:
      return <Globe className={className} />;
  }
}

export const ICON_OPTIONS = [
  { key: 'globe', label: 'Globe' },
  { key: 'message-square', label: 'Chat' },
  { key: 'cpu', label: 'CPU' },
  { key: 'terminal', label: 'Terminal' },
  { key: 'search', label: 'Search' },
  { key: 'code', label: 'Code' },
  { key: 'layers', label: 'Layers' },
  { key: 'orbit', label: 'Orbit' },
  { key: 'box', label: 'Box' },
  { key: 'grid', label: 'Grid' },
  { key: 'radar', label: 'Radar' },
];

export type Language = 'th' | 'en';

export type ServiceCategory =
  | 'chatbot'
  | 'research'
  | 'writing'
  | 'image'
  | 'video'
  | 'voice'
  | 'music'
  | 'translator'
  | 'presentation'
  | 'all_in_one'
  | 'custom';

export type DrawerTab = 'services' | 'backup' | 'pwa';

export interface AIService {
  id: string;
  name: string;
  url: string;
  category: ServiceCategory;
  descriptionTh: string;
  descriptionEn: string;
  accentColor: string;
  iconKey: string;
  isFavorite: boolean;
  isEnabled: boolean;
  order: number;
  isCustom: boolean;
  pricing?: string;
  privacy?: string;
  loginRequired?: boolean;
  bestFor?: string[];
}

export interface HubData {
  version: number;
  language: Language;
  services: AIService[];
  catalogVersion?: string;
  lastSyncedAt?: string;
  updatedAt: string;
}

export interface CatalogResponse {
  version: string;
  fetchedAt: string;
  totalCount: number;
  services: AIService[];
  source: string;
}

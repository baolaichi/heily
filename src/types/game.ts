export type CoupleRole = 'boy' | 'girl';

export type BuildingKey = 'house' | 'garden' | 'barn' | 'slaughterhouse';

export type CouplePageId =
  | 'home'
  | 'locket'
  | 'wishes'
  | 'bucketlist'
  | 'plant'
  | 'heartbeat'
  | 'timeline'
  | 'capsule';

export type ActiveToolMode =
  | { kind: 'inspect' }
  | { kind: 'plant'; cropId: string }
  | { kind: 'animal'; animalId: string }
  | { kind: 'fertilize' }
  | { kind: 'move_building'; buildingId: BuildingKey }
  | { kind: 'place_deco'; decoId: string };

export interface IsoCoord {
  gx: number;
  gy: number;
}

export interface CoupleLandmarkConfig {
  pageId: CouplePageId;
  title: string;
  short: string;
  icon: string;
  gx: number;
  gy: number;
  color: string;
}

export interface PlacedDecoration {
  uid: string;
  decoId: string;
  gx: number;
  gy: number;
}

export interface FarmPlot {
  id: number;
  cropId: string | null;
  plantedAt: number;
  durationMs: number;
  gx?: number;
  gy?: number;
}

export interface FarmAnimalSlot {
  id: number;
  animalId: string | null;
  raisedAt: number;
  durationMs: number;
  lastByproductAt: number;
  gx?: number;
  gy?: number;
}

export interface SlaughterQueueItem {
  uid: string;
  productId: string;
  startedAt: number;
  readyAt: number;
}

export interface FarmBuildings {
  house: number;
  garden: number;
  barn: number;
  slaughterhouse: number;
}

export interface FarmState {
  role: CoupleRole;
  gold: number;
  diamonds: number;
  exp: number;
  level: number;
  buildings: FarmBuildings;
  buildingPositions?: Partial<Record<BuildingKey, IsoCoord>>;
  decorations?: PlacedDecoration[];
  plots: FarmPlot[];
  animals: FarmAnimalSlot[];
  slaughterQueue: SlaughterQueueItem[];
  inventory: Record<string, number>;
  items: Record<string, number>;
  invisUntil: number;
  guardActive: boolean;
  questStats: {
    harvestCount: number;
    slaughterCount: number;
    sellCount: number;
    raidCount: number;
  };
  claimedQuests: Record<string, number>;
  stolenCount?: number;
  repelledCount?: number;
}

export interface MarketListing {
  uid: string;
  sellerRole: CoupleRole;
  goodId: string;
  qty: number;
  priceEach: number;
  createdAt: number;
}

export interface RaidLogEntry {
  uid: string;
  actorRole: CoupleRole;
  targetRole: CoupleRole;
  message: string;
  timestamp: number;
}

export interface FarmWorldState {
  farms: Record<CoupleRole, FarmState>;
  marketListings: MarketListing[];
  raidLogs: RaidLogEntry[];
  hotDemandsDate: string;
  hotDemands: string[];
  lastUpdated: number;
}

export type SceneInteractTarget =
  | { type: 'plot'; index: number; gx: number; gy: number }
  | { type: 'animal'; index: number; gx: number; gy: number }
  | { type: 'building'; id: BuildingKey; gx: number; gy: number }
  | { type: 'landmark'; pageId: CouplePageId; title: string; gx: number; gy: number }
  | { type: 'decoration'; uid: string; decoId: string; gx: number; gy: number }
  | { type: 'ground'; gx: number; gy: number };

export type FloatingPanelId =
  | 'warehouse'
  | 'shop'
  | 'build'
  | 'quests'
  | 'raids'
  | 'achievements'
  | null;

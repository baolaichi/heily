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
  | { kind: 'move_plot'; plotIndex: number }
  | { kind: 'place_structure'; structureId: string }
  | { kind: 'move_structure'; uid: string; structureId: string }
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

export interface PlacedStructure {
  uid: string;
  structureId: string;
  gx: number;
  gy: number;
  buildStartedAt?: number;
  buildReadyAt?: number;
}

export interface UpgradingBuildingState {
  buildingId: BuildingKey;
  targetLevel: number;
  startedAt: number;
  readyAt: number;
}

export interface WorkerContractState {
  tier: 'farmer' | 'manager';
  name: string;
  autoCropId: string;
  autoReplant: boolean;
  startedAt: number;
  expiresAt: number;
  harvestedCount: number;
  plantedCount: number;
}

export interface PlacedDecoration {
  uid: string;
  decoId: string;
  gx: number;
  gy: number;
}

export type WeatherKind = 'sunny' | 'rainy' | 'breeze' | 'storm' | 'drought';
export type MarketCycleKind = 'normal' | 'inflation' | 'crash' | 'boom';
export type PlayerSpecialty = 'none' | 'farmer' | 'rancher' | 'merchant';
export type CropQuality = 'normal' | 'fine' | 'premium';
export type StaffRole = 'farmer' | 'manager';
export type StaffSkill = 'farming' | 'ranching' | 'management';
export type StaffStatus = 'working' | 'resting' | 'no_materials' | 'waiting' | 'paused_unpaid';
export type BusinessModelId = 'agriculture' | 'livestock' | 'integrated';
export type AutomationMode = 'manual' | 'managed' | 'policy';

export interface FarmStaffMember {
  uid: string;
  name: string;
  avatarSprite: string;
  role: StaffRole;
  skill: StaffSkill;
  level: number;
  exp: number;
  efficiency: number;
  dailyWage: number;
  hiredAt: number;
  status: StaffStatus;
  tasksCompleted: number;
}

export interface StaffCandidate {
  uid: string;
  name: string;
  avatarSprite: string;
  role: StaffRole;
  skill: StaffSkill;
  efficiency: number;
  dailyWage: number;
  hireFee: number;
  minLevel: number;
}

export interface BusinessPlan {
  primaryCropId: string;
  primaryRatioPct: number;
  secondaryCropId: string;
  minFeedReserve: number;
  preferredBuyerId: string;
  maxBudgetPerCycle: number;
  minSellPrice: number;
  autoSellLimit: number;
}

export interface SupplyContract {
  uid: string;
  buyerId: string;
  buyerName: string;
  goodId: string;
  qty: number;
  deliveredQty: number;
  priceEach: number;
  bonusGold: number;
  minQuality: CropQuality;
  expiresAt: number;
  status: 'open' | 'accepted' | 'in_progress' | 'completed' | 'expired' | 'cancelled';
  acceptedBy?: CoupleRole | null;
}

export interface FarmPlot {
  id: number;
  cropId: string | null;
  plantedAt: number;
  durationMs: number;
  helpedAt?: number;
  watered?: boolean;
  soilLv?: number;
  gx?: number;
  gy?: number;
}

export interface FarmAnimalSlot {
  id: number;
  animalId: string | null;
  raisedAt: number;
  durationMs: number;
  lastByproductAt: number;
  fed?: boolean;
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

export interface TxHistoryEntry {
  uid: string;
  text: string;
  deltaGold?: number;
  deltaGems?: number;
  deltaRep?: number;
  timestamp: number;
}

export interface FarmState {
  role: CoupleRole;
  gold: number;
  diamonds: number;
  reputation: number;
  intimacy?: number;
  specialty?: PlayerSpecialty;
  landTier?: number;
  extraPlotsBought?: number;
  officeLv?: number;
  staff?: FarmStaffMember[];
  lastPayrollAt?: number;
  businessModel?: BusinessModelId;
  automationMode?: AutomationMode;
  businessPlan?: BusinessPlan;
  buyerTrust?: Record<string, number>;
  managerReport?: string;
  exp: number;
  level: number;
  buildings: FarmBuildings;
  buildingPositions?: Partial<Record<BuildingKey, IsoCoord>>;
  placedStructures?: PlacedStructure[];
  decorations?: PlacedDecoration[];
  upgradingBuilding?: UpgradingBuildingState | null;
  worker?: WorkerContractState | null;
  plots: FarmPlot[];
  animals: FarmAnimalSlot[];
  slaughterQueue: SlaughterQueueItem[];
  inventory: Record<string, number>;
  qualityStock?: Record<string, { fine?: number; premium?: number }>;
  items: Record<string, number>;
  invisUntil: number;
  protectedUntil?: number;
  guardActive: boolean;
  dailyRaidCount?: number;
  dailyRaidDate?: string;
  questStats: {
    harvestCount: number;
    slaughterCount: number;
    sellCount: number;
    raidCount: number;
    feedCount?: number;
  };
  dailyQuestStats?: {
    date: string;
    harvestCount: number;
    slaughterCount: number;
    sellCount: number;
    feedCount: number;
  };
  claimedQuests: Record<string, number>;
  claimedDailyQuests?: Record<string, boolean>;
  specialOrders?: SpecialOrder[];
  ordersDate?: string;
  mailbox?: FarmMailItem[];
  txHistory?: TxHistoryEntry[];
  stolenCount?: number;
  repelledCount?: number;
  lastUpkeepAt?: number;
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

export type FireworkStyle = 'classic' | 'heart' | 'dragon' | 'firecracker';

export interface CoopBanhChungState {
  status: 'idle' | 'cooking' | 'ready';
  riceUnits: number;
  beanUnits: number;
  scallionUnits: number;
  meatUnits: number;
  riceBy?: string;
  beanBy?: string;
  scallionBy?: string;
  meatBy?: string;
  startedAt: number;
  readyAt: number;
  stokes: number;
  lastStokedBy?: CoupleRole | null;
  lastStokedAt?: number;
  claimedBoy: boolean;
  claimedGirl: boolean;
}

export interface SharedFireworkEvent {
  uid: string;
  style: FireworkStyle;
  label: string;
  senderRole: CoupleRole;
  senderName: string;
  launchedAt: number;
}

export interface TradeContract {
  uid: string;
  title: string;
  isWholesale?: boolean;
  reqs: Record<string, number | undefined>;
  delivered?: Record<string, number | undefined>;
  rewardGold: number;
  rewardDiamonds: number;
  rewardRep: number;
  status: 'open' | 'accepted' | 'completed';
  acceptedBy?: CoupleRole | null;
}

export interface AuctionListing {
  uid: string;
  sellerRole: CoupleRole;
  itemKind: 'good' | 'item';
  itemId: string;
  qty: number;
  startPrice: number;
  currentBid: number;
  highestBidder?: CoupleRole | null;
  endsAt: number;
  settled?: boolean;
}

export interface SpecialOrder {
  uid: string;
  clientName: string;
  clientAvatar: string;
  title: string;
  reqs: Record<string, number | undefined>;
  rewardGold: number;
  rewardDiamonds: number;
  rewardRep: number;
  penaltyGold: number;
  penaltyDiamonds: number;
  durationSec: number;
  createdAt: number;
  acceptedAt?: number;
  deadlineAt?: number;
  status: 'pending' | 'accepted' | 'declined' | 'completed' | 'failed_penalized';
}

export interface FarmMailItem {
  uid: string;
  kind: 'order_new' | 'order_done' | 'order_penalty' | 'couple_gift' | 'system';
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
}

export type WeddingThemeId = 'royal_red' | 'sakura_pink' | 'golden_empire';

export interface WeddingState {
  fundDiamonds: number;
  goalDiamonds: number;
  boyContributed: number;
  girlContributed: number;
  married: boolean;
  marriedAt: number;
  theme?: WeddingThemeId;
  boyVow?: string;
  girlVow?: string;
  ringLevel?: number;
  partyCount?: number;
  lastPartyAt?: number;
}

export interface FarmWorldState {
  farms: Record<CoupleRole, FarmState>;
  wedding?: WeddingState;
  coopBanhChung?: CoopBanhChungState;
  sharedFirework?: SharedFireworkEvent | null;
  weather?: WeatherKind;
  contracts?: TradeContract[];
  supplyContracts?: SupplyContract[];
  recruitPool?: StaffCandidate[];
  auctions?: AuctionListing[];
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
  | { type: 'structure'; uid: string; structureId: string; gx: number; gy: number }
  | { type: 'construction'; targetKind: 'structure' | 'building'; uid?: string; buildingId?: BuildingKey; name: string; startedAt: number; readyAt: number; gx: number; gy: number }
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
  | 'wedding'
  | 'coop_tet'
  | 'workers'
  | 'mailbox'
  | null;

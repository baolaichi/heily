// Sprite Loader ưu tiên PNG tách nền trong /public/sprites/farm/, fallback tự động sang 2D Vector Canvas

export type FarmSpriteKey =
  | 'house_lv1'
  | 'house_lv2'
  | 'house_lv3'
  | 'house_lv4'
  | 'barn'
  | 'slaughterhouse'
  | 'windmill'
  | 'silo'
  | 'garden'
  | 'tree'
  | 'peach_tree'
  | 'cow'
  | 'pig'
  | 'chicken'
  | 'golden_goose'
  | 'guard_dog'
  | 'farmer_boy'
  | 'farmer_girl'
  | 'bridge';

const SPRITE_FILES: Record<FarmSpriteKey, string> = {
  house_lv1: '/sprites/farm/house_lv1.png',
  house_lv2: '/sprites/farm/house_lv2.png',
  house_lv3: '/sprites/farm/house_lv3.png',
  house_lv4: '/sprites/farm/house_lv4.png',
  barn: '/sprites/farm/barn.png',
  slaughterhouse: '/sprites/farm/slaughterhouse.png',
  windmill: '/sprites/farm/windmill.png',
  silo: '/sprites/farm/silo.png',
  garden: '/sprites/farm/garden.png',
  tree: '/sprites/farm/tree.png',
  peach_tree: '/sprites/farm/peach_tree.png',
  cow: '/sprites/farm/cow.png',
  pig: '/sprites/farm/pig.png',
  chicken: '/sprites/farm/chicken.png',
  golden_goose: '/sprites/farm/golden_goose.png',
  guard_dog: '/sprites/farm/guard_dog.png',
  farmer_boy: '/sprites/farm/farmer_boy.png',
  farmer_girl: '/sprites/farm/farmer_girl.png',
  bridge: '/sprites/farm/bridge.png',
};

const cache = new Map<FarmSpriteKey, HTMLImageElement>();
const failed = new Set<FarmSpriteKey>();
let started = false;

export function preloadFarmSprites(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  (Object.keys(SPRITE_FILES) as FarmSpriteKey[]).forEach((key) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0) {
        cache.set(key, img);
      } else {
        failed.add(key);
      }
    };
    img.onerror = () => {
      failed.add(key);
    };
    img.src = SPRITE_FILES[key];
  });
}

export function getReadySprite(key: FarmSpriteKey): HTMLImageElement | null {
  if (failed.has(key)) return null;
  const img = cache.get(key);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

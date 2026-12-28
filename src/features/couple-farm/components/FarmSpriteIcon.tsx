import { useEffect, useState } from 'react';
import { FarmSpriteId } from '../config/spriteConfig';
import { getSpriteUiSrc, getTrimmedSprite } from '../services/spriteManager';

const dataUrlCache = new Map<FarmSpriteId, string>();

interface FarmSpriteIconProps {
  id: FarmSpriteId;
  alt?: string;
  className?: string;
}

export default function FarmSpriteIcon({ id, alt = '', className = 'w-5 h-5' }: FarmSpriteIconProps) {
  const [src, setSrc] = useState<string>(() => dataUrlCache.get(id) || getSpriteUiSrc(id));

  useEffect(() => {
    const cached = dataUrlCache.get(id);
    if (cached) {
      setSrc(cached);
      return undefined;
    }
    const check = () => {
      const entry = getTrimmedSprite(id);
      if (entry) {
        const url = entry.bitmap.canvas.toDataURL();
        dataUrlCache.set(id, url);
        setSrc(url);
        return true;
      }
      return false;
    };
    if (check()) return undefined;
    const timer = setInterval(() => {
      if (check()) clearInterval(timer);
    }, 350);
    return () => clearInterval(timer);
  }, [id]);

  return (
    <img
      src={src}
      alt={alt || id}
      className={`object-contain select-none pointer-events-none shrink-0 ${className}`}
      loading="lazy"
    />
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';

const SYNC_EVENT = 'bimatdoita_floating_widget_sync';

export function getFloatingHiddenState(id) {
  try {
    return localStorage.getItem(`bimatdoita_hidden_${id}`) === 'true';
  } catch {
    return false;
  }
}

export function setFloatingHiddenState(id, hidden) {
  try {
    localStorage.setItem(`bimatdoita_hidden_${id}`, hidden ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { id, hidden } }));
  } catch {}
}

export function resetFloatingPositions() {
  try {
    localStorage.removeItem('bimatdoita_pos_chat');
    localStorage.removeItem('bimatdoita_pos_music');
    localStorage.removeItem('bimatdoita_hidden_chat');
    localStorage.removeItem('bimatdoita_hidden_music');
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { reset: true } }));
  } catch {}
}

function clampToViewport(x, y, widthGuess, heightGuess) {
  if (typeof window === 'undefined') return { x, y };
  const pad = 8;
  const maxX = Math.max(pad, window.innerWidth - widthGuess - pad);
  const maxY = Math.max(pad, window.innerHeight - heightGuess - pad);
  return {
    x: Math.round(Math.min(maxX, Math.max(pad, x))),
    y: Math.round(Math.min(maxY, Math.max(pad, y))),
  };
}

/**
 * Hook quản lý vị trí kéo thả tự do + trạng thái ẩn/hiện đồng bộ cho nút nổi (Chat / Nhạc).
 */
export function useFloatingWidget(id, getDefaultPos, bounds = { width: 72, height: 56 }) {
  const getDefaultRef = useRef(getDefaultPos);
  getDefaultRef.current = getDefaultPos;

  const [isHidden, setIsHiddenState] = useState(() => getFloatingHiddenState(id));
  const [isDragging, setIsDragging] = useState(false);

  const [pos, setPos] = useState(() => {
    try {
      const saved = localStorage.getItem(`bimatdoita_pos_${id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return clampToViewport(parsed.x, parsed.y, bounds.width, bounds.height);
        }
      }
    } catch {}
    const def = getDefaultPos();
    return clampToViewport(def.x, def.y, bounds.width, bounds.height);
  });

  const posRef = useRef(pos);
  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  const setHidden = useCallback(
    (next) => {
      const resolved = typeof next === 'function' ? next(getFloatingHiddenState(id)) : Boolean(next);
      setIsHiddenState(resolved);
      setFloatingHiddenState(id, resolved);
    },
    [id]
  );

  // Đồng bộ khi bấm nút bật/tắt từ Navbar hoặc tab khác
  useEffect(() => {
    const onSync = (e) => {
      if (e.detail?.reset) {
        setIsHiddenState(false);
        const def = getDefaultRef.current();
        setPos(clampToViewport(def.x, def.y, bounds.width, bounds.height));
        return;
      }
      if (e.detail?.id === id) {
        setIsHiddenState(Boolean(e.detail.hidden));
      }
    };
    window.addEventListener(SYNC_EVENT, onSync);
    return () => window.removeEventListener(SYNC_EVENT, onSync);
  }, [id, bounds.width, bounds.height]);

  // Giữ nút không trôi khỏi màn hình khi xoay / đổi cỡ cửa sổ
  useEffect(() => {
    const onResize = () => {
      setPos((p) => clampToViewport(p.x, p.y, bounds.width, bounds.height));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [bounds.width, bounds.height]);

  const containerRef = useRef(null);
  const suppressClickRef = useRef(false);

  const onPointerDownDrag = useCallback(
    (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      // Bỏ qua nếu bấm trực tiếp vào nút Ẩn nhỏ bên trong
      if (e.target.closest('[data-no-drag="true"]')) return;

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const startX = posRef.current.x;
      const startY = posRef.current.y;
      const elRect = containerRef.current?.getBoundingClientRect();
      const w = elRect?.width || bounds.width;
      const h = elRect?.height || bounds.height;
      let moved = false;

      const onMove = (ev) => {
        const dx = ev.clientX - startClientX;
        const dy = ev.clientY - startClientY;
        if (!moved && Math.hypot(dx, dy) > 6) {
          moved = true;
          suppressClickRef.current = true;
          setIsDragging(true);
        }
        if (moved) {
          const clamped = clampToViewport(startX + dx, startY + dy, w, h);
          setPos(clamped);
        }
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        setIsDragging(false);
        if (moved) {
          try {
            localStorage.setItem(`bimatdoita_pos_${id}`, JSON.stringify(posRef.current));
          } catch {}
          setTimeout(() => {
            suppressClickRef.current = false;
          }, 80);
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [id, bounds.width, bounds.height]
  );

  const shouldSuppressClick = useCallback(() => suppressClickRef.current, []);

  return {
    containerRef,
    pos,
    isHidden,
    isDragging,
    setHidden,
    onPointerDownDrag,
    shouldSuppressClick,
  };
}

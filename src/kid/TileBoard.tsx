import { useRef, useState } from 'react';
import { sparkles } from '../lib/confetti';
import { sfx } from '../lib/sound';
import { say } from '../lib/speech';

export interface TileT {
  id: string;
  text: string;
}

const VOW = ['a', 'e', 'i', 'o', 'u'];

function tileClass(t: TileT, syllables: boolean) {
  if (syllables) return 'sylla wide';
  if (t.text.length > 1) return 'team wide';
  return VOW.includes(t.text.toLowerCase()) ? 'vowel' : '';
}

/** Letter tiles kids drag (or tap) into slots. The parent owns where every tile is. */
export function TileBoard(props: {
  slots: (TileT | null)[];
  tray: (TileT | null)[];
  locked?: boolean[];
  shake?: number[];
  win?: boolean;
  glowId?: string;
  selectedId?: string;
  syllables?: boolean;
  disabled?: boolean;
  /** Say the tile's text when picked up (sound names for letters are not reliable, so off by default). */
  speakTiles?: boolean;
  onDrop: (tileId: string, slot: number | null) => void;
  onTapTray: (tileId: string) => void;
  onTapSlot: (slot: number) => void;
}) {
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [drag, setDrag] = useState<{ tile: TileT; x: number; y: number; w: number; h: number; hover: number | null } | null>(null);
  const start = useRef<{ x: number; y: number; tile: TileT; from: 'tray' | number; ox: number; oy: number; w: number; h: number; moved: boolean } | null>(null);

  const slotAt = (x: number, y: number) => {
    let best: number | null = null;
    let bestD = Infinity;
    slotRefs.current.forEach((el, i) => {
      if (!el || props.locked?.[i]) return;
      const r = el.getBoundingClientRect();
      const pad = 30;
      if (x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad) {
        const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    });
    return best;
  };

  const down = (e: React.PointerEvent<HTMLButtonElement>, tile: TileT, from: 'tray' | number) => {
    if (props.disabled) return;
    if (typeof from === 'number' && props.locked?.[from]) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, tile, from, ox: e.clientX - r.left, oy: e.clientY - r.top, w: r.width, h: r.height, moved: false };
  };

  const move = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 8) return;
    if (!s.moved) {
      s.moved = true;
      sfx.pick();
      if (props.speakTiles) void say(s.tile.text);
    }
    setDrag({ tile: s.tile, x: e.clientX - s.ox, y: e.clientY - s.oy, w: s.w, h: s.h, hover: slotAt(e.clientX, e.clientY) });
  };

  const up = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (!s.moved) {
      setDrag(null);
      if (s.from === 'tray') props.onTapTray(s.tile.id);
      else props.onTapSlot(s.from);
      return;
    }
    const target = slotAt(e.clientX, e.clientY);
    setDrag(null);
    if (target !== null) {
      sfx.snap();
      const r = slotRefs.current[target]?.getBoundingClientRect();
      if (r) sparkles(r.left + r.width / 2, r.top + r.height / 2, 8);
      props.onDrop(s.tile.id, target);
    } else if (s.from !== 'tray') {
      sfx.whoosh();
      props.onDrop(s.tile.id, null);
    } else sfx.whoosh();
  };

  const tileBtn = (t: TileT, from: 'tray' | number, extra = '', style?: React.CSSProperties) => (
    <button
      key={t.id}
      style={style}
      className={`tile ${tileClass(t, !!props.syllables)} ${extra} ${drag?.tile.id === t.id ? 'ghost' : ''} ${props.glowId === t.id ? 'glow' : ''} ${props.selectedId === t.id ? 'selected' : ''}`}
      onPointerDown={(e) => down(e, t, from)}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        start.current = null;
        setDrag(null);
      }}
      aria-label={t.text}
    >
      {t.text}
    </button>
  );

  return (
    <>
      <div className="slots">
        {props.slots.map((t, i) => (
          <div
            key={i}
            ref={(el) => { slotRefs.current[i] = el; }}
            className={`slot ${props.syllables || (t && t.text.length > 1) ? 'wide' : ''} ${t ? 'filled' : ''} ${drag?.hover === i ? 'hover' : ''}`}
            onClick={() => !t && props.onTapSlot(i)}
          >
            {t &&
              tileBtn(
                t,
                i,
                `${props.locked?.[i] ? 'locked' : ''} ${props.shake?.includes(i) ? 'shake' : ''} ${props.win ? 'win' : ''}`,
                props.win ? { animationDelay: `${i * 0.09}s` } : undefined,
              )}
          </div>
        ))}
      </div>
      <div className="tray">
        {props.tray.map((t, i) => (t ? tileBtn(t, 'tray') : <span key={'gap' + i} className="tile ghost" />))}
      </div>
      {drag && (
        <div
          className={`tile dragging ${tileClass(drag.tile, !!props.syllables)}`}
          style={{ left: drag.x, top: drag.y, width: drag.w, height: drag.h }}
        >
          {drag.tile.text}
        </div>
      )}
    </>
  );
}

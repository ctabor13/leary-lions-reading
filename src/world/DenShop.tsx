import { motion } from 'motion/react';
import { burst, centerOf } from '../lib/confetti';
import { L } from '../lib/lines';
import { sfx } from '../lib/sound';
import { say } from '../lib/speech';
import { Pic } from '../ui/common';
import { DEN_ITEMS, yardFull, type DenItem, type DenState } from './den';

/** Leo's shop: spend stars on things for the den. */
export function DenShop(props: { stars: number; den: DenState; onBuy: (item: DenItem) => void; onBook: () => void }) {
  const left = Math.max(0, props.stars - props.den.spent);
  const full = yardFull(props.den);
  const owned = (id: string) => props.den.items.filter((x) => x === id).length;
  return (
    <div>
      <div className="shop-head">
        <span className="shop-wallet">
          <Pic e="⭐" size={30} /> {left} {left === 1 ? 'star' : 'stars'} to spend
        </span>
        <span className="spacer" />
        <button className="big-go small-go" onClick={() => { sfx.tap(); props.onBook(); }}>
          <Pic e="📒" size={30} /> My Sticker Book
        </button>
      </div>
      {full && <div className="shop-note">Your yard is full! What a cozy den.</div>}
      <div className="shop-grid">
        {DEN_ITEMS.map((item, i) => {
          const can = left >= item.cost && !full;
          return (
            <motion.button
              key={item.id}
              className={`shop-item ${can ? '' : 'cant'}`}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: i * 0.025, type: 'spring', stiffness: 400, damping: 20 }}
              whileHover={can ? { y: -6, rotate: -2 } : undefined}
              whileTap={can ? { scale: 0.9 } : { x: [0, -6, 6, 0] }}
              onClick={(e) => {
                if (!can) {
                  sfx.wrong();
                  void say(full ? L.yardFull() : L.needStars());
                  return;
                }
                sfx.pop();
                const [x, y] = centerOf(e.currentTarget);
                burst(x, y, 50);
                props.onBuy(item);
                void say(L.bought(item.a, item.name));
              }}
            >
              {owned(item.id) > 0 && <span className="owned">×{owned(item.id)}</span>}
              <Pic e={item.e} size={56} />
              <span className="shop-name">{item.name}</span>
              <span className="shop-price">
                <Pic e="⭐" size={18} /> {item.cost}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

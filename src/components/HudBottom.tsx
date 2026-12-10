import { memo } from 'react';
import type { ItemDef } from '../game/types';

interface HudBottomProps {
  gaugePct: number;
  items: [ItemDef | null, ItemDef | null];
  canFuseItems?: boolean;
  activeGimmickBadge?: string | null;
  onUseItem: (idx: 0 | 1) => void;
  onFuseItems?: () => void;
}

export const HudBottom = memo(function HudBottom({
  gaugePct,
  items,
  canFuseItems = false,
  activeGimmickBadge = null,
  onUseItem,
  onFuseItems,
}: HudBottomProps) {
  const hasAnyItem = Boolean(items[0] || items[1]);

  return (
    <footer className="hud-bottom">
      <div className="gauge-wrap">
        <div className="gauge-text">
          <span>
            ⚡ 특수탄 충전 {activeGimmickBadge ? `· ${activeGimmickBadge}` : hasAnyItem ? '' : '· 100% 시 획득'}
          </span>
          <span>{gaugePct}%</span>
        </div>
        <div className="gauge-bar-bg">
          <div className="gauge-bar-fill" style={{ width: `${gaugePct}%` }} />
        </div>
      </div>

      {hasAnyItem && (
        <div className="item-slots">
          {canFuseItems && onFuseItems && (
            <button
              type="button"
              className="btn-fuse"
              onClick={onFuseItems}
              title="두 아이템을 합체해 메가 퓨전 탄환 생성"
            >
              🧪 합체
            </button>
          )}
          {([0, 1] as const).map((idx) => {
            const item = items[idx];
            return (
              <button
                key={idx}
                type="button"
                className={`item-slot${item ? ' filled' : ''}`}
                onClick={() => onUseItem(idx)}
                disabled={!item}
                aria-label={item ? `${item.label} 아이템 장착` : `빈 아이템 슬롯 ${idx + 1}`}
              >
                {item && (
                  <>
                    <span>{item.icon}</span>
                    <span className="item-slot-tag">{item.label}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
    </footer>
  );
});

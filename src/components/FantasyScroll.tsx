import type { ReactNode } from 'react';

interface FantasyScrollProps {
  children: ReactNode;
  maxWidth?: number;
}

/**
 * Unrolled 16-bit fantasy parchment scroll frame built from 3 pixel-aligned assets:
 * top mahogany/gold roller + seamless aged parchment body + bottom roller with wax seal.
 */
export function FantasyScroll({ children, maxWidth = 960 }: FantasyScrollProps) {
  return (
    <section className="fantasy-scroll" style={{ maxWidth }}>
      <img
        src="./assets/illustrations/scroll_roller_top.png"
        alt=""
        aria-hidden="true"
        className="fantasy-scroll-cap fantasy-scroll-cap-top pixel"
        draggable={false}
      />
      <div
        className="fantasy-scroll-body"
        style={{ backgroundImage: "url('./assets/illustrations/scroll_parchment_body.png')" }}
      >
        <div className="fantasy-scroll-content">{children}</div>
      </div>
      <img
        src="./assets/illustrations/scroll_roller_bottom.png"
        alt=""
        aria-hidden="true"
        className="fantasy-scroll-cap fantasy-scroll-cap-bottom pixel"
        draggable={false}
      />
    </section>
  );
}

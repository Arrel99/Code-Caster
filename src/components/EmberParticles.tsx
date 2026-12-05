import type { CSSProperties } from 'react';

const MOTES: Array<{
  left: string;
  dur: string;
  delay: string;
  drift: string;
  tone?: 'arcane' | 'emerald';
}> = [
  { left: '8%', dur: '7.2s', delay: '0s', drift: '18px' },
  { left: '19%', dur: '8.6s', delay: '-2.1s', drift: '-14px', tone: 'arcane' },
  { left: '32%', dur: '6.8s', delay: '-4.4s', drift: '22px' },
  { left: '46%', dur: '9.1s', delay: '-1.3s', drift: '-20px', tone: 'emerald' },
  { left: '58%', dur: '7.6s', delay: '-5.2s', drift: '16px' },
  { left: '71%', dur: '8.2s', delay: '-3.0s', drift: '-18px', tone: 'arcane' },
  { left: '83%', dur: '6.5s', delay: '-0.8s', drift: '14px' },
  { left: '92%', dur: '8.8s', delay: '-4.9s', drift: '-16px', tone: 'emerald' },
];

/** Pure GPU-composited floating candlelight & arcane embers (zero JS animation loop). */
export function EmberParticles() {
  return (
    <div className="ember-layer" aria-hidden="true">
      {MOTES.map((m, i) => (
        <span
          key={i}
          className={`ember-mote ${m.tone || ''}`}
          style={
            {
              left: m.left,
              '--dur': m.dur,
              '--delay': m.delay,
              '--drift': m.drift,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

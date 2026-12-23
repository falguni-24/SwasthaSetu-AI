import { useState } from 'react';

interface BarItem {
  label: string;
  value: number;
}

export function InteractiveBarChart({
  title,
  items,
  color = '#0284c7',
}: {
  title: string;
  items: BarItem[];
  color?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const max = Math.max(1, ...items.map((i) => i.value));

  return (
    <div className="card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.75rem',
        }}
      >
        <h3 style={{ margin: 0, fontSize: '1rem' }}>{title}</h3>
        {hoveredIdx !== null && items[hoveredIdx] && (
          <span className="role-badge">
            {items[hoveredIdx].label}: {items[hoveredIdx].value}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          No data for selected filters.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {items.map((item, idx) => {
            const pct = Math.max(6, Math.round((item.value / max) * 100));
            return (
              <div
                key={item.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    marginBottom: 3,
                  }}
                >
                  <span>{item.label}</span>
                  <span>{item.value}</span>
                </div>
                <div className="chart-track">
                  <div
                    className="chart-fill"
                    style={{
                      width: `${pct}%`,
                      background: hoveredIdx === idx ? '#0f766e' : color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function RecoveryTrendChart({
  title,
  points,
  caption,
}: {
  title: string;
  points: Array<{ label: string; painLevel: number; status: string }>;
  caption?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const w = 360;
  const h = 140;
  const pad = 22;

  const coords = points.map((p, idx) => {
    const x =
      points.length <= 1
        ? w / 2
        : pad + (idx / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((p.painLevel - 1) / 9) * (h - pad * 2);
    return { ...p, x, y };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <div className="card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.5rem',
        }}
      >
        <h3 style={{ margin: 0, fontSize: '1rem' }}>{title}</h3>
        {active !== null && coords[active] && (
          <span className="role-badge">
            {coords[active].label}: Pain {coords[active].painLevel}/10 ({coords[active].status})
          </span>
        )}
      </div>

      {coords.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          No recovery check-ins submitted yet.
        </p>
      ) : (
        <svg
          viewBox={`0 0 ${w} ${h}`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
          role="img"
          aria-label={title}
        >
          <line
            x1={pad}
            y1={h - pad}
            x2={w - pad}
            y2={h - pad}
            stroke="currentColor"
            strokeOpacity={0.2}
          />
          <line
            x1={pad}
            y1={pad}
            x2={pad}
            y2={h - pad}
            stroke="currentColor"
            strokeOpacity={0.2}
          />
          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke="#0f766e"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyline}
            />
          )}
          {coords.map((c, idx) => (
            <g
              key={c.label}
              onMouseEnter={() => setActive(idx)}
              onMouseLeave={() => setActive(null)}
              style={{ cursor: 'pointer' }}
            >
              <circle
                cx={c.x}
                cy={c.y}
                r={active === idx ? 7 : 5}
                fill="#0284c7"
                stroke="#ffffff"
                strokeWidth="2"
              />
            </g>
          ))}
        </svg>
      )}
      <div className="muted" style={{ fontSize: '0.78rem', marginTop: '0.25rem' }}>
        {caption ?? 'Lower pain trend (1 = comfortable, 10 = severe) indicates steady recovery.'}
      </div>
    </div>
  );
}


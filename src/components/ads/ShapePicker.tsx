import type { ShapeKind } from '../../api/ads'

export const SHAPE_OPTIONS: { kind: ShapeKind; label: string }[] = [
  { kind: 'rectangle', label: 'Rectangle' },
  { kind: 'rounded', label: 'Rounded' },
  { kind: 'circle', label: 'Circle' },
  { kind: 'ellipse', label: 'Ellipse' },
  { kind: 'triangle', label: 'Triangle' },
  { kind: 'diamond', label: 'Diamond' },
  { kind: 'pentagon', label: 'Pentagon' },
  { kind: 'hexagon', label: 'Hexagon' },
  { kind: 'octagon', label: 'Octagon' },
  { kind: 'trapezoid', label: 'Trapezoid' },
  { kind: 'parallelogram', label: 'Parallelogram' },
  { kind: 'star', label: 'Star' },
  { kind: 'line', label: 'Line' },
  { kind: 'zigzag', label: 'Zig-zag' },
  { kind: 'arrow', label: 'Arrow' },
]

function polygonPoints(sides: number, cx = 50, cy = 50, r = 38) {
  const pts: string[] = []
  for (let i = 0; i < sides; i += 1) {
    const angle = (Math.PI * 2 * i) / sides - Math.PI / 2
    pts.push(`${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`)
  }
  return pts.join(' ')
}

export function ShapeDiagram({
  kind,
  fill = '#344054',
  stroke = '#344054',
}: {
  kind: ShapeKind
  fill?: string
  stroke?: string
}) {
  const common = { viewBox: '0 0 100 100', width: '100%', height: '100%', 'aria-hidden': true as const }

  switch (kind) {
    case 'rectangle':
      return (
        <svg {...common}>
          <rect x="18" y="28" width="64" height="44" fill={fill} />
        </svg>
      )
    case 'rounded':
      return (
        <svg {...common}>
          <rect x="18" y="28" width="64" height="44" rx="12" fill={fill} />
        </svg>
      )
    case 'circle':
      return (
        <svg {...common}>
          <circle cx="50" cy="50" r="32" fill={fill} />
        </svg>
      )
    case 'ellipse':
      return (
        <svg {...common}>
          <ellipse cx="50" cy="50" rx="38" ry="24" fill={fill} />
        </svg>
      )
    case 'triangle':
      return (
        <svg {...common}>
          <polygon points="50,14 86,82 14,82" fill={fill} />
        </svg>
      )
    case 'diamond':
      return (
        <svg {...common}>
          <polygon points="50,12 88,50 50,88 12,50" fill={fill} />
        </svg>
      )
    case 'pentagon':
      return (
        <svg {...common}>
          <polygon points={polygonPoints(5)} fill={fill} />
        </svg>
      )
    case 'hexagon':
      return (
        <svg {...common}>
          <polygon points={polygonPoints(6)} fill={fill} />
        </svg>
      )
    case 'octagon':
      return (
        <svg {...common}>
          <polygon points={polygonPoints(8, 50, 50, 36)} fill={fill} />
        </svg>
      )
    case 'trapezoid':
      return (
        <svg {...common}>
          <polygon points="28,24 72,24 88,78 12,78" fill={fill} />
        </svg>
      )
    case 'parallelogram':
      return (
        <svg {...common}>
          <polygon points="28,24 88,24 72,76 12,76" fill={fill} />
        </svg>
      )
    case 'star':
      return (
        <svg {...common}>
          <polygon
            points="50,10 61,38 92,38 67,58 76,88 50,70 24,88 33,58 8,38 39,38"
            fill={fill}
          />
        </svg>
      )
    case 'line':
      return (
        <svg {...common}>
          <line x1="12" y1="50" x2="88" y2="50" stroke={stroke} strokeWidth="6" strokeLinecap="round" />
        </svg>
      )
    case 'zigzag':
      return (
        <svg {...common}>
          <polyline
            points="10,62 28,30 46,62 64,30 82,62"
            fill="none"
            stroke={stroke}
            strokeWidth="5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'arrow':
      return (
        <svg {...common}>
          <polygon points="12,40 58,40 58,22 88,50 58,78 58,60 12,60" fill={fill} />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <rect x="18" y="28" width="64" height="44" fill={fill} />
        </svg>
      )
  }
}

/** Full-bleed shape matching Flutter AdShapePainter (fills element box). */
export function ShapeFill({
  kind,
  fill = '#0F766E',
}: {
  kind: ShapeKind
  fill?: string
}) {
  const stretch = { viewBox: '0 0 100 100', width: '100%', height: '100%', preserveAspectRatio: 'none' as const }
  const meet = { viewBox: '0 0 100 100', width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet' as const }

  switch (kind) {
    case 'rectangle':
      return (
        <svg {...stretch}>
          <rect x="0" y="0" width="100" height="100" fill={fill} />
        </svg>
      )
    case 'rounded':
      return (
        <svg {...stretch}>
          <rect x="0" y="0" width="100" height="100" rx="18" fill={fill} />
        </svg>
      )
    case 'circle':
      return (
        <svg {...meet}>
          <circle cx="50" cy="50" r="50" fill={fill} />
        </svg>
      )
    case 'ellipse':
      return (
        <svg {...stretch}>
          <ellipse cx="50" cy="50" rx="50" ry="50" fill={fill} />
        </svg>
      )
    case 'triangle':
      return (
        <svg {...meet}>
          <polygon points={polygonPoints(3, 50, 50, 50)} fill={fill} />
        </svg>
      )
    case 'diamond':
      return (
        <svg {...meet}>
          <polygon points="50,0 100,50 50,100 0,50" fill={fill} />
        </svg>
      )
    case 'pentagon':
      return (
        <svg {...meet}>
          <polygon points={polygonPoints(5, 50, 50, 50)} fill={fill} />
        </svg>
      )
    case 'hexagon':
      return (
        <svg {...meet}>
          <polygon points={polygonPoints(6, 50, 50, 50)} fill={fill} />
        </svg>
      )
    case 'octagon':
      return (
        <svg {...meet}>
          <polygon points={polygonPoints(8, 50, 50, 50)} fill={fill} />
        </svg>
      )
    case 'trapezoid':
      return (
        <svg {...stretch}>
          <polygon points="20,0 80,0 100,100 0,100" fill={fill} />
        </svg>
      )
    case 'parallelogram':
      return (
        <svg {...stretch}>
          <polygon points="22,0 100,0 78,100 0,100" fill={fill} />
        </svg>
      )
    case 'star':
      return (
        <svg {...meet}>
          <polygon
            points="50,0 61,35 98,35 68,57 79,91 50,70 21,91 32,57 2,35 39,35"
            fill={fill}
          />
        </svg>
      )
    case 'line':
      return (
        <svg {...stretch}>
          <line x1="0" y1="50" x2="100" y2="50" stroke={fill} strokeWidth="8" strokeLinecap="round" />
        </svg>
      )
    case 'zigzag':
      return (
        <svg {...stretch}>
          <polyline
            points="0,70 25,25 50,70 75,25 100,70"
            fill="none"
            stroke={fill}
            strokeWidth="7"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'arrow':
      return (
        <svg {...stretch}>
          <polygon points="0,35 58,35 58,12 100,50 58,88 58,65 0,65" fill={fill} />
        </svg>
      )
    default:
      return (
        <svg {...stretch}>
          <rect x="0" y="0" width="100" height="100" fill={fill} />
        </svg>
      )
  }
}

export function ShapePicker({
  value,
  onChange,
}: {
  value: ShapeKind
  onChange: (kind: ShapeKind) => void
}) {
  return (
    <div className="shape-picker">
      <span className="shape-picker-title">Shape</span>
      <div className="shape-picker-grid">
        {SHAPE_OPTIONS.map(({ kind, label }) => (
          <button
            key={kind}
            type="button"
            className={`shape-picker-item ${value === kind ? 'active' : ''}`}
            title={label}
            onClick={() => onChange(kind)}
          >
            <span className="shape-picker-diagram">
              <ShapeDiagram kind={kind} fill="#0f766e" stroke="#0f766e" />
            </span>
            <span className="shape-picker-label">{label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

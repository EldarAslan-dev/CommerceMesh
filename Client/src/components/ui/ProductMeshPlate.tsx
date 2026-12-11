import { Boxes, Cpu, Layers3, Package } from 'lucide-react'
import { useId } from 'react'

function hashString(input: string) {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0
  }
  return hash
}

const icons = [Package, Boxes, Layers3, Cpu] as const

export function ProductMeshPlate({ sku, seed }: { sku: string; seed: string }) {
  const patternId = useId()
  const hash = hashString(`${sku}:${seed}`)
  const variant = hash % 4
  const Icon = icons[variant]
  const nodeX = 56 + (hash % 28)
  const nodeY = 26 + ((hash >> 4) % 24)
  const auxX = 188 + ((hash >> 8) % 34)
  const auxY = 74 + ((hash >> 12) % 26)

  return (
    <div className="product-plate" data-variant={variant} aria-hidden="true">
      <svg className="product-plate-svg" viewBox="0 0 280 140" fill="none" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id={patternId} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" stroke="currentColor" strokeOpacity="0.11" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="280" height="140" fill={`url(#${patternId})`} />
        <path
          d={`M ${nodeX} ${nodeY} L 140 70 L ${auxX} ${auxY}`}
          stroke="currentColor"
          strokeOpacity="0.34"
          strokeWidth="1.4"
          strokeDasharray={variant % 2 === 0 ? '4 4' : undefined}
        />
        <circle cx="140" cy="70" r="38" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.2" />
        <circle cx="140" cy="70" r="56" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
        <circle cx={nodeX} cy={nodeY} r="4.5" fill="currentColor" fillOpacity="0.65" />
        <circle cx={auxX} cy={auxY} r="4.5" fill="currentColor" fillOpacity="0.45" />
      </svg>
      <span className="product-plate-badge">
        <Icon size={24} strokeWidth={1.5} />
      </span>
      <span className="product-plate-sku">{sku}</span>
    </div>
  )
}

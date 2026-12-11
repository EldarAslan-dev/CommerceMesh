import { Link } from 'react-router-dom'

export function Brand({ to = '/catalog' }: { to?: string }) {
  return <Link className="brand" to={to}><img src="/brand/mark.svg" alt="" width="36" height="36" />CommerceMesh</Link>
}

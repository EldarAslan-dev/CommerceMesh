import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'

export function RouteErrorPage() {
  return <main className="public-main">
    <section className="state-box access-page">
      <h1>Səhifə yüklənmədi</h1>
      <p>Bağlantını yoxlayın və səhifəni yenidən açın.</p>
      <div className="form-actions">
        <Button onClick={() => window.location.reload()}>Yenidən yüklə</Button>
        <Link className="button secondary" to="/catalog">Kataloqa qayıt</Link>
      </div>
    </section>
  </main>
}

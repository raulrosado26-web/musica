import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex flex-col items-center gap-4">
        <h1 className="font-display text-3xl font-bold">No encontramos esta página</h1>
        <Link to="/" className="rounded-[var(--radius-btn)] bg-accent px-5 py-3 font-semibold text-on-accent">
          Ir al inicio
        </Link>
      </div>
    </main>
  )
}

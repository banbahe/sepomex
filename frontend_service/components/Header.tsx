export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-neutral-800 bg-neutral-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 font-bold text-neutral-950">
            CP
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">SEPOMEX</h1>
            <p className="text-xs text-neutral-500">CRUD Códigos Postales</p>
          </div>
        </div>
      </div>
    </header>
  );
}
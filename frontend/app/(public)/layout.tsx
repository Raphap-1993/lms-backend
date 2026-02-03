export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto grid min-h-screen w-full max-w-6xl gap-8 px-6 py-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
      <section className="hidden rounded-[30px] bg-aya-gradient p-10 text-white shadow-float lg:block">
        <p className="text-xs uppercase tracking-[0.16em] text-white/80">Aya Healing Retreats</p>
        <h1 className="mt-4 text-4xl font-semibold">Icaros Learning Portal</h1>
        <p className="mt-4 text-sm text-white/90">
          Study each icaro with presence, complete each module in sequence, and integrate every lesson into your
          personal practice.
        </p>
      </section>
      <section className="mx-auto w-full max-w-md">{children}</section>
    </main>
  );
}

export default function ClubScoringLoading() {
  return <main className="mx-auto max-w-[1280px] animate-pulse px-4 py-8 md:px-8"><div className="h-10 w-44 rounded-sm bg-surface-sunken" /><div className="mt-6 grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((item) => <div key={item} className="h-24 rounded-md border border-rule bg-surface" />)}</div><div className="mt-7 grid gap-5 xl:grid-cols-2"><div className="h-[520px] rounded-md border border-rule bg-surface" /><div className="h-[520px] rounded-md border border-rule bg-surface" /></div></main>;
}

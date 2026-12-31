export default function ClubWorkspaceLoading() {
  return (
    <main aria-busy="true" className="mx-auto w-full max-w-[1440px] px-4 py-8 md:px-8">
      <div className="h-4 w-28 animate-pulse rounded bg-surface-sunken" />
      <div className="mt-3 h-9 w-52 animate-pulse rounded bg-surface-sunken" />
      <div className="mt-3 h-5 max-w-2xl animate-pulse rounded bg-surface-sunken" />
      <div className="mt-8 grid gap-4">
        {[0, 1, 2].map((item) => <div key={item} className="h-28 animate-pulse rounded-md border border-rule bg-surface" />)}
      </div>
    </main>
  );
}

export default function ShellLoading() {
  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:pt-8">
      <div className="animate-pulse">
        <div className="h-3 w-32 rounded-full bg-panel2" />
        <div className="mt-3 h-8 w-52 rounded-full bg-panel2" />
        <div className="mt-3 h-3.5 w-80 max-w-full rounded-full bg-panel" />
        <div className="mt-5 flex gap-2">
          <div className="h-9 w-24 rounded-full bg-panel" />
          <div className="h-9 w-24 rounded-full bg-panel" />
          <div className="h-9 w-24 rounded-full bg-panel" />
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,340px)]">
          <div className="space-y-4">
            <div className="h-[360px] rounded-[28px] border border-line bg-panel" />
            <div className="grid gap-3 xl:grid-cols-2">
              <div className="h-56 rounded-[24px] border border-line bg-panel" />
              <div className="h-56 rounded-[24px] border border-line bg-panel" />
            </div>
          </div>
          <div className="space-y-4">
            <div className="h-64 rounded-[24px] border border-line bg-panel" />
            <div className="h-72 rounded-[24px] border border-line bg-panel" />
          </div>
        </div>
      </div>
    </main>
  );
}

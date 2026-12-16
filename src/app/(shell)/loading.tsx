export default function ShellLoading() {
  return (
    <main className="mx-auto max-w-[1180px] px-4 pb-10 pt-4 sm:px-6 lg:px-8 lg:pt-8">
      <div className="animate-pulse">
        <div className="h-8 w-48 rounded-full bg-[#e6e3f0]" />
        <div className="mt-3 h-4 w-72 max-w-full rounded-full bg-[#e9e6f2]" />
        <div className="mt-6 h-12 w-full rounded-full bg-white shadow-soft" />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-[24px] bg-white shadow-soft" />
          ))}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-[24px] bg-white shadow-soft" />
          ))}
        </div>
      </div>
    </main>
  );
}

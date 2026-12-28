export default function ProductDetailLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="mb-6 h-4 w-64 animate-pulse rounded bg-[#E5DFD2]/60" />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="aspect-square animate-pulse rounded-2xl bg-[#E5DFD2]/60" />
        </div>
        <div className="space-y-4 lg:col-span-6">
          <div className="h-4 w-28 animate-pulse rounded bg-[#E5DFD2]/60" />
          <div className="h-10 w-3/4 animate-pulse rounded bg-[#E5DFD2]/60" />
          <div className="h-16 w-full animate-pulse rounded bg-[#E5DFD2]/60" />
          <div className="h-20 w-full animate-pulse rounded-xl bg-[#E5DFD2]/60" />
          <div className="flex gap-2">
            <div className="h-11 w-28 animate-pulse rounded-xl bg-[#E5DFD2]/60" />
            <div className="h-11 w-28 animate-pulse rounded-xl bg-[#E5DFD2]/60" />
          </div>
          <div className="h-12 w-full animate-pulse rounded-xl bg-[#E5DFD2]/60" />
        </div>
      </div>
    </div>
  );
}

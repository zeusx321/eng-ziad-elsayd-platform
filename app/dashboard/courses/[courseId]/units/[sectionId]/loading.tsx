export default function UnitDashboardLoading() {
  return (
    <div className="flex flex-col gap-6 pb-12 animate-pulse">
      <div className="h-5 w-72 rounded-lg bg-white/5" />
      <div className="h-40 rounded-3xl bg-[#111727] border border-white/10" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 h-72 rounded-2xl bg-[#111727] border border-white/10" />
        <div className="lg:col-span-8 space-y-6">
          <div className="h-36 rounded-2xl bg-[#111727] border border-white/10" />
          <div className="aspect-video rounded-2xl bg-[#111727] border border-white/10" />
        </div>
      </div>
    </div>
  );
}

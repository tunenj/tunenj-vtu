export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-7">
      <div>
        <div className="h-8 w-64 rounded-lg bg-gray-200" />

        <div className="mt-3 h-4 w-48 rounded-lg bg-gray-200" />
      </div>

      <div className="h-56 rounded-2xl bg-gray-200" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-24 rounded-2xl bg-gray-200"
          />
        ))}
      </div>

      <div className="h-6 w-40 rounded-lg bg-gray-200" />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-36 rounded-2xl bg-gray-200"
          />
        ))}
      </div>

      <div className="h-64 rounded-2xl bg-gray-200" />
    </div>
  );
}

import Link from "next/link";

const networks = [
  {
    name: "MTN",
    color: "bg-yellow-400 text-black",
  },
  {
    name: "Airtel",
    color: "bg-red-600 text-white",
  },
  {
    name: "Glo",
    color: "bg-green-600 text-white",
  },
  {
    name: "9mobile",
    color: "bg-green-900 text-white",
  },
];

const plans = ["500MB", "1GB", "2GB", "5GB", "10GB"];

export default function Pricing() {
  return (
    <section id="pricing" className="bg-gray-50 py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-14 text-center">
          <span className="text-sm font-semibold uppercase text-emerald-700">
            Data Plans
          </span>

          <h2 className="mt-3 text-3xl font-bold text-gray-900 md:text-4xl">
            Affordable Data for Every Network
          </h2>

          <p className="mt-4 text-gray-500">
            Choose your preferred mobile network and
            explore available data bundles.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {networks.map((network) => (
            <div
              key={network.name}
              className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
            >
              <div
                className={`${network.color} p-6 text-center text-2xl font-bold`}
              >
                {network.name}
              </div>

              <div className="p-6">
                {plans.map((plan) => (
                  <div
                    key={plan}
                    className="flex items-center justify-between border-b border-gray-100 py-4"
                  >
                    <span className="font-medium text-gray-800">
                      {plan}
                    </span>

                    <span className="text-xs text-gray-500">
                      Check availability
                    </span>
                  </div>
                ))}

                <Link
                  href="/register"
                  className="mt-6 block rounded-lg bg-emerald-700 py-3 text-center font-medium text-white hover:bg-emerald-800"
                >
                  Buy Data
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

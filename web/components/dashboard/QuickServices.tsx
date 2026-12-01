import Link from "next/link";
import {
  Smartphone,
  Wifi,
  Zap,
  Tv,
  GraduationCap,
  Wallet,
  ArrowUpRight,
} from "lucide-react";

const services = [
  {
    name: "Buy Airtime",
    description: "Recharge any network",
    href: "/dashboard/airtime",
    icon: Smartphone,
    color: "text-emerald-600",
    background: "bg-emerald-50",
  },
  {
    name: "Buy Data",
    description: "Affordable data bundles",
    href: "/dashboard/data",
    icon: Wifi,
    color: "text-blue-600",
    background: "bg-blue-50",
  },
  {
    name: "Electricity",
    description: "Pay electricity bills",
    href: "/dashboard/electricity",
    icon: Zap,
    color: "text-amber-600",
    background: "bg-amber-50",
  },
  {
    name: "Cable TV",
    description: "Renew your subscription",
    href: "/dashboard/cable-tv",
    icon: Tv,
    color: "text-purple-600",
    background: "bg-purple-50",
  },
  {
    name: "Exam PINs",
    description: "Purchase exam PINs",
    href: "/dashboard/exam-pins",
    icon: GraduationCap,
    color: "text-orange-600",
    background: "bg-orange-50",
  },
  {
    name: "Fund Wallet",
    description: "Add money to your wallet",
    href: "/dashboard/wallet",
    icon: Wallet,
    color: "text-teal-600",
    background: "bg-teal-50",
  },
];

export default function QuickServices() {
  return (
    <section>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-gray-900">
          Quick Services
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          What would you like to do today?
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        {services.map(
          ({
            name,
            description,
            href,
            icon: Icon,
            color,
            background,
          }) => (
            <Link
              key={name}
              href={href}
              className="group rounded-2xl border border-gray-100 bg-white p-4 transition-all hover:-translate-y-1 hover:border-emerald-200 hover:shadow-md sm:p-5"
            >
              <div className="flex items-start justify-between">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl ${background} ${color}`}
                >
                  <Icon size={24} />
                </div>

                <ArrowUpRight
                  size={17}
                  className="text-gray-300 transition group-hover:text-emerald-600"
                />
              </div>

              <h3 className="mt-4 text-sm font-semibold text-gray-900 sm:text-base">
                {name}
              </h3>

              <p className="mt-1 text-xs leading-relaxed text-gray-500">
                {description}
              </p>
            </Link>
          )
        )}
      </div>
    </section>
  );
}
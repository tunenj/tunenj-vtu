
import Link from "next/link";
import {
  ArrowRight,
  Smartphone,
  Wifi,
  Zap,
  Tv,
  Wallet,
  ShieldCheck,
} from "lucide-react";

const services = [
  { name: "Airtime", icon: Smartphone },
  { name: "Data", icon: Wifi },
  { name: "Electricity", icon: Zap },
  { name: "Cable TV", icon: Tv },
];

export default function Hero() {
  return (
    <section className="overflow-hidden bg-emerald-50">
      <div className="mx-auto grid max-w-7xl items-center gap-16 px-6 py-20 lg:grid-cols-2 lg:py-28">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck size={16} />
            YOUR EVERYDAY PAYMENT PLATFORM
          </div>

          <h1 className="text-4xl font-bold leading-tight tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
            Buy Data, Airtime & Pay Bills
            <span className="text-emerald-700">
              {" "}with Ease.
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-600">
            Purchase affordable data bundles, recharge
            airtime, pay electricity bills and renew
            your cable TV subscriptions from one
            convenient platform.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/register"
              className="flex items-center gap-2 rounded-xl bg-emerald-700 px-7 py-4 font-semibold text-white hover:bg-emerald-800"
            >
              Create Free Account
              <ArrowRight size={18} />
            </Link>

            <Link
              href="/login"
              className="rounded-xl border border-emerald-700 px-7 py-4 font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              Login
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap gap-5 text-sm text-gray-600">
            <span>✓ Free Registration</span>
            <span>✓ Easy Payments</span>
            <span>✓ Transaction History</span>
          </div>
        </div>

        {/* Dashboard illustration */}

        <div className="mx-auto w-full max-w-sm rounded-[2rem] border-8 border-gray-900 bg-white p-5 shadow-2xl">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500">
                Welcome back
              </p>
              <h3 className="font-bold text-gray-900">
                Hello, Customer
              </h3>
            </div>

            <div className="rounded-full bg-emerald-100 p-3">
              <Wallet className="text-emerald-700" />
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-700 p-6 text-white">
            <p className="text-sm text-emerald-100">
              Wallet Balance
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              ₦25,000.00
            </h2>

            <div className="mt-5 rounded-lg bg-white/20 py-3 text-center text-sm">
              + Fund Wallet
            </div>
          </div>

          <h3 className="mb-4 mt-6 font-semibold text-gray-900">
            Quick Services
          </h3>

          <div className="grid grid-cols-2 gap-3">
            {services.map(({ name, icon: Icon }) => (
              <div
                key={name}
                className="flex flex-col items-center gap-3 rounded-xl bg-emerald-50 p-5"
              >
                <Icon className="h-7 w-7 text-emerald-700" />
                <span className="text-sm font-medium text-gray-700">
                  {name}
                </span>
              </div>
            ))}
          </div>

          <p className="mt-5 text-center text-xs text-gray-400">
            Dashboard preview
          </p>
        </div>
      </div>
    </section>
  );
}

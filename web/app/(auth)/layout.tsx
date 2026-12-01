import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Smartphone,
  Wifi,
  Zap,
  Tv,
} from "lucide-react";

const services = [
  { name: "Airtime Recharge", icon: Smartphone },
  { name: "Data Bundles", icon: Wifi },
  { name: "Electricity Bills", icon: Zap },
  { name: "Cable TV", icon: Tv },
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50 lg:grid lg:grid-cols-2">
      {/* Left Branding Section */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#092d20] p-12 text-white lg:flex">
        <Link href="/">
          <Image
            src="/images/logo2.png"
            alt="Tunenj"
            width={180}
            height={60}
            className="h-16 w-auto object-contain"
          />
        </Link>

        <div className="relative z-10">
          <span className="rounded-full bg-white/10 px-4 py-2 text-sm text-emerald-200">
            Your everyday payment platform
          </span>

          <h1 className="mt-8 max-w-lg text-5xl font-bold leading-tight">
            Digital payments made simple.
          </h1>

          <p className="mt-6 max-w-md text-lg leading-relaxed text-emerald-100/70">
            Buy airtime, purchase data bundles and pay
            your everyday bills from one convenient
            platform.
          </p>

          <div className="mt-10 grid grid-cols-2 gap-4">
            {services.map(({ name, icon: Icon }) => (
              <div
                key={name}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-4"
              >
                <Icon className="h-6 w-6 text-emerald-400" />
                <span className="text-sm">{name}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-sm text-emerald-100/60">
          © {new Date().getFullYear()} Tunenj.
          All rights reserved.
        </p>

        <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-emerald-500/10" />
      </aside>

      {/* Right Authentication Section */}
      <main className="flex min-h-screen flex-col px-6 py-8 sm:px-12">
        <Link
          href="/"
          className="inline-flex items-center gap-2 self-start text-sm font-medium text-gray-600 hover:text-emerald-700"
        >
          <ArrowLeft size={17} />
          Back to home
        </Link>

        <div className="mt-6 lg:hidden">
          <Image
            src="/images/logo.png"
            alt="Tunenj"
            width={160}
            height={60}
            className="mx-auto h-16 w-auto object-contain"
          />
        </div>

        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-md">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
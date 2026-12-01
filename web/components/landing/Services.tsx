
import Link from "next/link";
import {
  Smartphone,
  Wifi,
  Zap,
  Tv,
  GraduationCap,
  ArrowUpRight,
} from "lucide-react";

const services = [
  {
    title: "Airtime Recharge",
    description:
      "Recharge your phone across supported Nigerian mobile networks.",
    icon: Smartphone,
  },
  {
    title: "Data Bundles",
    description:
      "Purchase affordable internet data bundles for your preferred network.",
    icon: Wifi,
  },
  {
    title: "Electricity Bills",
    description:
      "Pay prepaid and postpaid electricity bills from your account.",
    icon: Zap,
  },
  {
    title: "Cable TV",
    description:
      "Renew your DSTV, GOtv and Startimes subscriptions.",
    icon: Tv,
  },
  {
    title: "Exam PINs",
    description:
      "Purchase supported examination and result-checking PINs.",
    icon: GraduationCap,
  },
];

export default function Services() {
  return (
    <section id="services" className="bg-white py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
            Our Services
          </span>

          <h2 className="mt-3 text-3xl font-bold text-gray-900 md:text-4xl">
            Everything You Need in One Place
          </h2>

          <p className="mt-4 text-gray-500">
            Manage your everyday digital payments
            without unnecessary complications.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(({ title, description, icon: Icon }) => (
            <div
              key={title}
              className="group rounded-2xl border border-gray-200 p-8 transition hover:border-emerald-500 hover:shadow-lg"
            >
              <div className="mb-6 inline-flex rounded-xl bg-emerald-100 p-4 text-emerald-700">
                <Icon size={28} />
              </div>

              <h3 className="text-xl font-semibold text-gray-900">
                {title}
              </h3>

              <p className="mt-3 leading-relaxed text-gray-500">
                {description}
              </p>

              <Link
                href="/register"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700"
              >
                Get Started
                <ArrowUpRight size={16} />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

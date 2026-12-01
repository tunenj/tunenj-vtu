
import {
  ShieldCheck,
  Zap,
  BadgePercent,
  Headphones,
  History,
  Smartphone,
} from "lucide-react";

const features = [
  {
    title: "Account Security",
    description:
      "Email verification and transaction PIN protection.",
    icon: ShieldCheck,
  },
  {
    title: "Convenient Transactions",
    description:
      "Purchase digital services without visiting physical stores.",
    icon: Zap,
  },
  {
    title: "Affordable Pricing",
    description:
      "Explore available data bundles and service prices.",
    icon: BadgePercent,
  },
  {
    title: "Customer Support",
    description:
      "Get assistance with your account and transactions.",
    icon: Headphones,
  },
  {
    title: "Transaction History",
    description:
      "Keep track of your payments and wallet activities.",
    icon: History,
  },
  {
    title: "Mobile Friendly",
    description:
      "Access your account from your smartphone or computer.",
    icon: Smartphone,
  },
];

export default function Features() {
  return (
    <section className="bg-white py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-14 text-center">
          <span className="text-sm font-semibold uppercase text-emerald-700">
            Why Choose Us
          </span>

          <h2 className="mt-3 text-3xl font-bold text-gray-900 md:text-4xl">
            Built for Your Everyday Needs
          </h2>
        </div>

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ title, description, icon: Icon }) => (
            <div key={title} className="flex items-start gap-4">
              <div className="shrink-0 rounded-xl bg-emerald-100 p-4 text-emerald-700">
                <Icon size={24} />
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {title}
                </h3>

                <p className="mt-2 leading-relaxed text-gray-500">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

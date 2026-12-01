
import {
  UserPlus,
  Wallet,
  ShoppingBag,
} from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Create an Account",
    description:
      "Register with your basic information and verify your email address.",
    icon: UserPlus,
  },
  {
    number: "02",
    title: "Fund Your Wallet",
    description:
      "Add money to your wallet using an available payment method.",
    icon: Wallet,
  },
  {
    number: "03",
    title: "Purchase Services",
    description:
      "Set your transaction PIN and start purchasing your preferred services.",
    icon: ShoppingBag,
  },
];

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="bg-emerald-50 py-24"
    >
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-16 text-center">
          <span className="text-sm font-semibold uppercase text-emerald-700">
            How It Works
          </span>

          <h2 className="mt-3 text-3xl font-bold text-gray-900 md:text-4xl">
            Get Started in Three Simple Steps
          </h2>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {steps.map(({ number, title, description, icon: Icon }) => (
            <div
              key={number}
              className="relative rounded-2xl bg-white p-8 text-center shadow-sm"
            >
              <span className="absolute right-5 top-4 text-4xl font-bold text-emerald-100">
                {number}
              </span>

              <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Icon size={28} />
              </div>

              <h3 className="text-xl font-semibold text-gray-900">
                {title}
              </h3>

              <p className="mt-4 leading-relaxed text-gray-500">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

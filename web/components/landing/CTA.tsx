
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function CTA() {
  return (
    <section className="bg-white px-6 pb-20">
      <div className="mx-auto max-w-7xl rounded-3xl bg-emerald-700 px-6 py-20 text-center text-white">
        <h2 className="text-3xl font-bold md:text-5xl">
          Ready to Get Started?
        </h2>

        <p className="mx-auto mt-5 max-w-xl text-lg text-emerald-100">
          Create your free account and enjoy a more
          convenient way to manage your everyday
          digital payments.
        </p>

        <Link
          href="/register"
          className="mt-8 inline-flex items-center gap-3 rounded-xl bg-white px-8 py-4 font-semibold text-emerald-700 transition hover:bg-emerald-50"
        >
          Create Free Account
          <ArrowRight size={20} />
        </Link>
      </div>
    </section>
  );
}
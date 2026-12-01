
import { Star } from "lucide-react";

interface Testimonial {
  name: string;
  comment: string;
  rating: number;
}

const testimonials: Testimonial[] = [];

export default function Testimonials() {
  if (testimonials.length === 0) return null;

  return (
    <section className="bg-white py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-14 text-center">
          <span className="text-sm font-semibold uppercase text-emerald-700">
            Testimonials
          </span>

          <h2 className="mt-3 text-3xl font-bold text-gray-900 md:text-4xl">
            What Our Customers Say
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {testimonials.map((item, index) => (
            <div
              key={index}
              className="rounded-2xl border border-gray-200 p-8"
            >
              <div className="mb-5 flex gap-1">
                {Array.from({
                  length: Math.min(5, Math.max(0, item.rating)),
                }).map((_, i) => (
                  <Star
                    key={i}
                    size={18}
                    className="fill-yellow-400 text-yellow-400"
                  />
                ))}
              </div>

              <p className="leading-relaxed text-gray-600">
                {item.comment}
              </p>

              <h3 className="mt-6 font-semibold text-gray-900">
                {item.name}
              </h3>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

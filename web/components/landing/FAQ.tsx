
"use client";

import { useState } from "react";
import { Plus, Minus } from "lucide-react";

const faqs = [
  {
    question: "What is VTUPay?",
    answer:
      "VTUPay is a digital payment platform for purchasing airtime, data bundles, electricity and cable TV subscriptions.",
  },
  {
    question: "Is registration free?",
    answer:
      "Yes. You can create an account without paying a registration fee.",
  },
  {
    question: "Do I need NIN or BVN to register?",
    answer:
      "Basic account registration requires your name, email, phone number and password. Additional identity verification may be required for certain financial services.",
  },
  {
    question: "How do I fund my wallet?",
    answer:
      "Log in to your dashboard, navigate to your wallet and choose an available payment method.",
  },
  {
    question: "What is a transaction PIN?",
    answer:
      "A transaction PIN is a security code used to authorize purchases and wallet transactions.",
  },
  {
    question: "What happens if my transaction fails?",
    answer:
      "Check your transaction history for its status and contact customer support if the issue remains unresolved.",
  },
];

export default function FAQ() {
  const [activeIndex, setActiveIndex] =
    useState<number | null>(null);

  return (
    <section id="faq" className="bg-white py-24">
      <div className="mx-auto max-w-3xl px-6">
        <div className="mb-12 text-center">
          <span className="text-sm font-semibold uppercase text-emerald-700">
            FAQ
          </span>

          <h2 className="mt-3 text-3xl font-bold text-gray-900 md:text-4xl">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <div
              key={index}
              className="rounded-xl border border-gray-200"
            >
              <button
                type="button"
                aria-expanded={activeIndex === index}
                aria-controls={`faq-answer-${index}`}
                onClick={() =>
                  setActiveIndex(
                    activeIndex === index ? null : index
                  )
                }
                className="flex w-full items-center justify-between gap-4 p-5 text-left font-semibold text-gray-800"
              >
                {faq.question}

                {activeIndex === index ? (
                  <Minus
                    size={20}
                    className="shrink-0 text-emerald-700"
                  />
                ) : (
                  <Plus
                    size={20}
                    className="shrink-0 text-emerald-700"
                  />
                )}
              </button>

              <div
                id={`faq-answer-${index}`}
                hidden={activeIndex !== index}
                className="px-5 pb-5 leading-relaxed text-gray-500"
              >
                {faq.answer}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

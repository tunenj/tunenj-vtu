import Link from "next/link";
import Image from "next/image";

const quickLinks = [
  { name: "Home", href: "/" },
  { name: "Services", href: "/#services" },
  { name: "Pricing", href: "/#pricing" },
  { name: "FAQ", href: "/#faq" },
];

const accountLinks = [
  { name: "Register", href: "/register" },
  { name: "Login", href: "/login" },
  { name: "Forgot Password", href: "/forgot-password" },
];

const legalLinks = [
  { name: "Privacy Policy", href: "/privacy-policy" },
  { name: "Terms of Service", href: "/terms-of-service" },
  { name: "Contact Us", href: "/contact" },
];

export default function Footer() {
  return (
    <footer className="bg-[#092d20] text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 py-16 sm:grid-cols-2 lg:grid-cols-4">

        {/* Brand Logo and Description */}
        <div>
          <Link href="/" className="inline-flex items-center">
            <Image
              src="/images/logo2.png"
              alt="Tunenj Logo"
              width={160}
              height={60}
              className="h-14 w-auto object-contain"
            />
          </Link>

          <p className="mt-5 text-sm leading-relaxed text-emerald-100/70">
            Your convenient platform for airtime,
            data bundles, electricity bills and
            cable TV subscriptions.
          </p>
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="mb-5 font-semibold">
            Quick Links
          </h3>

          <div className="flex flex-col gap-4">
            {quickLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="text-sm text-emerald-100/70 transition-colors hover:text-white"
              >
                {link.name}
              </Link>
            ))}
          </div>
        </div>

        {/* Account Links */}
        <div>
          <h3 className="mb-5 font-semibold">
            Account
          </h3>

          <div className="flex flex-col gap-4">
            {accountLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="text-sm text-emerald-100/70 transition-colors hover:text-white"
              >
                {link.name}
              </Link>
            ))}
          </div>
        </div>

        {/* Support and Legal Links */}
        <div>
          <h3 className="mb-5 font-semibold">
            Support & Legal
          </h3>

          <div className="flex flex-col gap-4">
            {legalLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="text-sm text-emerald-100/70 transition-colors hover:text-white"
              >
                {link.name}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Copyright */}
      <div className="border-t border-white/10 px-6 py-6 text-center text-sm text-emerald-100/60">
        © {new Date().getFullYear()} Tunenj.
        All rights reserved.
      </div>
    </footer>
  );
}
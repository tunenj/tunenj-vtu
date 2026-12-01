import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tunenj",
  description: "Your everyday digital payment platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}

        <Toaster
          position="top-right"
          richColors
          closeButton
          duration={5000}
          theme="light"
        />
      </body>
    </html>
  );
}
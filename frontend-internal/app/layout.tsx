import "../styles/globals.css";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "LMS Internal UI",
  description: "Internal admin/instructor dashboard"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-10 px-6 py-12">
          {children}
        </main>
      </body>
    </html>
  );
}

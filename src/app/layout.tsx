import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Expense Splitter",
  description: "Split group costs with balances that explain themselves.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-background text-foreground">
        <div className="mx-auto flex min-h-full w-full max-w-[640px] flex-col px-4 md:px-6">
          {children}
        </div>
      </body>
    </html>
  );
}

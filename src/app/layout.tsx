import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import { LaunchBanner } from "@/components/launch-banner";
import { VisitTracker } from "@/components/visit-tracker";
import "./globals.css";

export const dynamic = "force-dynamic";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://jobpilot-ai-27247012938.asia-east1.run.app";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "JobPilot AI by ScriptWise (@stackbyankaj)",
    template: "%s | JobPilot AI by ScriptWise",
  },
  description:
    "Upload once. Match everywhere. Apply one by one. AI resume analysis, multi-source live job discovery, and sequential guided applications by ScriptWise (@stackbyankaj).",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icon-192.png",
  },
  openGraph: {
    title: "JobPilot AI by ScriptWise (@stackbyankaj)",
    description:
      "Upload once. Match everywhere. Apply one by one. AI job hunting & sequential application SaaS by ScriptWise.",
    url: appUrl,
    siteName: "JobPilot AI by ScriptWise",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "JobPilot AI by ScriptWise" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "JobPilot AI by ScriptWise (@stackbyankaj)",
    description: "Upload once. Match everywhere. Apply one by one.",
    images: ["/og-image.png"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "JobPilot AI",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070D19" },
    { media: "(prefers-color-scheme: light)", color: "#F8FAFC" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('jobpilot-theme');
                  if (saved === 'light') {
                    document.documentElement.classList.remove('dark');
                  } else {
                    document.documentElement.classList.add('dark');
                  }
                } catch (e) {
                  document.documentElement.classList.add('dark');
                }
              })();
            `,
          }}
        />
      </head>
      <body className="font-sans min-h-screen">
        <VisitTracker />
        <LaunchBanner />
        {children}
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}

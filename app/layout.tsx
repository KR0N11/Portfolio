import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, M_PLUS_Rounded_1c } from "next/font/google";
import { person } from "@/lib/content";
import "./globals.css";

/* The machine's face: labels, tags, the wordmark. Heavy weights only. */
const round = M_PLUS_Rounded_1c({
  variable: "--font-round",
  subsets: ["latin"],
  weight: ["700", "800"],
  preload: false,
});

/* Anything meant to be read as a sentence. */
const read = IBM_Plex_Sans({
  variable: "--font-read",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const description = "Ping Chun Lui, software developer in Montréal. A vending machine on a country road: every can is a project, a job or something I do.";

export const metadata: Metadata = {
  metadataBase: new URL("https://pingchunlui.ca"),
  title: { default: "Ping Chun Lui", template: "%s · Ping Chun Lui" },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Ping Chun Lui",
    title: "Ping Chun Lui",
    description,
    images: [{ url: "/og-pingdrop.jpg", width: 1200, height: 630, alt: "A pale green vending machine by a road through rice fields" }],
  },
  twitter: { card: "summary_large_image", title: "Ping Chun Lui", description, images: ["/og-pingdrop.jpg"] },
  // Google Search Console ownership check
  verification: { google: "abDuj9V8E24-4UlyfIqXdLyJ5nlKLMtg7YLAc-85A0I" },
};

/* Tells search engines the site's name (so results read "Ping Chun Lui",
   not the domain) and ties it to the same person's GitHub and LinkedIn. */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://pingchunlui.ca/#website",
      url: "https://pingchunlui.ca/",
      name: person.name,
      alternateName: "pingchunlui",
    },
    {
      "@type": "Person",
      "@id": "https://pingchunlui.ca/#person",
      name: person.name,
      url: "https://pingchunlui.ca/",
      jobTitle: person.role,
      alumniOf: { "@type": "CollegeOrUniversity", name: "Concordia University" },
      address: { "@type": "PostalAddress", addressLocality: "Montréal", addressCountry: "CA" },
      sameAs: [person.github, person.linkedin],
    },
  ],
};

export const viewport: Viewport = {
  themeColor: "#CFE6F2",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${read.variable} ${round.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import F4SeasonContent from "./season-content";
import "./season.css";

const title = "Campeonato Cubano de Simracing FIA F4 2027 | ADEC";
const description = "Participa en el Campeonato Cubano de Simracing FIA F4 2027. Ocho rondas en iRacing, premios especiales y participación abierta a pilotos nacionales e internacionales.";

export const metadata: Metadata = {
  ...(process.env.NEXT_PUBLIC_SITE_URL ? { metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL) } : {}),
  title,
  description,
  openGraph: { title, description, type: "website", images: [{ url: "/fia-f4-2027/hero.png", width: 1774, height: 887, alt: "Ilustración de un monoplaza de Fórmula 4 en pista" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/fia-f4-2027/hero.png"] },
};

export default function F4SeasonPage() {
  return <F4SeasonContent />;
}

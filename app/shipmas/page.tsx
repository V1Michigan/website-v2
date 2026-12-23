import type { Metadata } from "next";
import Shipmas from "./shipmas";
import "./styles.css";

export const metadata: Metadata = {
  title: "Shipmas 2026 · V1 Michigan",
  description: "Ride the Shipmas Express, share daily projects, and decorate your tree.",
  icons: { icon: "/shipmas/v1-logo-160.png" },
};

export default function ShipmasPage() {
  return (
    <div className="shipmas">
      <Shipmas />
    </div>
  );
}

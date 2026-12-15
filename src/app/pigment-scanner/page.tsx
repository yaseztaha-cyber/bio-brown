import type { Metadata } from "next";
import PigmentScanner from "@/components/pigment/PigmentScanner";

export const metadata: Metadata = { title: "Pigment Scanner — BIO BROWN" };

export default function PigmentScannerPage() {
  return <PigmentScanner />;
}

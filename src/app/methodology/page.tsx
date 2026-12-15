import type { Metadata } from "next";
import Methodology from "@/components/research/Methodology";

export const metadata: Metadata = {
  title: "Research Methodology — BIO BROWN",
  description:
    "Trial conditions, instruments, metric definitions, limitations and data provenance for the BIO BROWN 120-hour experiment and seven-day projection.",
};

export default function MethodologyPage() {
  return <Methodology />;
}

import type { Metadata } from "next";
import Analyzer from "@/components/analyzer/Analyzer";

export const metadata: Metadata = {
  title: "Shelf-life analyzer — BIO BROWN",
  description:
    "Combine sensor readings and a cauliflower photograph into a transparent shelf-life estimate built from published postharvest data.",
};

export default function AnalyzerPage() {
  return <Analyzer />;
}

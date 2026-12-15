import type { Metadata } from "next";
import Results from "@/components/research/Results";

export const metadata: Metadata = {
  title: "Experimental Results — BIO BROWN",
  description:
    "Reported 120-hour comparison of the six-perforation prototype, unwrapped control and sealed initial design, plus the seven-day recorded/projected timeline.",
};

export default function ResultsPage() {
  return <Results />;
}

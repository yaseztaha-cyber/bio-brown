import type { Metadata } from "next";
import AiLab from "@/components/ailab/AiLab";

export const metadata: Metadata = { title: "AI Lab — BIO BROWN" };

export default function AiLabPage() {
  return <AiLab />;
}

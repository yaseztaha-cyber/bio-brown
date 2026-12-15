import type { Metadata } from "next";
import Idea from "@/components/idea/Idea";

export const metadata: Metadata = { title: "The Idea — BIO BROWN" };

export default function IdeaPage() {
  return <Idea />;
}

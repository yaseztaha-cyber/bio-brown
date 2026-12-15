import type { Metadata } from "next";
import PigmentLab from "@/components/pigment/PigmentLab";

export const metadata: Metadata = {
  title: "Pigment Laboratory — BIO BROWN",
  description:
    "Literature reference scales for red cabbage anthocyanin and curcumin with interactive pH controls and BIOBROWN calibration checkpoints (pH 4, 7, 10).",
};

export default function PigmentLabPage() {
  return <PigmentLab />;
}

import type { Metadata } from "next";
import LiveDashboard from "@/components/live/LiveDashboard";

export const metadata: Metadata = {
  title: "Live hardware mode — BIO BROWN",
  description:
    "Connect an Arduino over USB and stream live DHT11 temperature, relative humidity and MQ-135 raw ADC readings into the BIO BROWN dashboard.",
};

export default function LivePage() {
  return <LiveDashboard />;
}

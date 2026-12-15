import type { Metadata } from "next";
import Dashboard from "@/components/dashboard/Dashboard";

export const metadata: Metadata = { title: "Sensor Dashboard — BIO BROWN" };

export default function DashboardPage() {
  return <Dashboard />;
}

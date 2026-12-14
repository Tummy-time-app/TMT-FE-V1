import type { Metadata } from "next";
import { VendorDashboard } from "@/components/vendor-portal/VendorDashboard";

export const metadata: Metadata = { title: "Vendor" };

export default function VendorPage() {
  return <VendorDashboard />;
}

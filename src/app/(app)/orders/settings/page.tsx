import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { DetailBody, DetailSection, Page, Text } from "@/pixel";
import { PrintStationClient } from "../print-station/print-station-client";
import { getStations } from "@/lib/stations-server";
import { PrinterPairing } from "@/components/orders/printer-pairing";

export const dynamic = "force-dynamic";

export default async function OrdersSettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  return (
    <Page title="Orders settings">
      <DetailBody>
        <DetailSection title="Printers">
          <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
            Pair a Bluetooth thermal printer. The device name and MAC address are shown when the
            printer exposes them; otherwise the Bluetooth device ID is used.
          </Text>
          <PrinterPairing />
        </DetailSection>

        <DetailSection title="Print station">
          <PrintStationClient stations={(await getStations()).map((st) => ({ code: st.code, name: st.name }))} />
        </DetailSection>
      </DetailBody>
    </Page>
  );
}

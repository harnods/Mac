import { redirect } from "next/navigation";

/** Locations became Stations (2026-12-03). */
export default function LocationsRedirect() {
  redirect("/settings/stations");
}

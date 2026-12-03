import { redirect } from "next/navigation";

/** Moved: the pipeline has a tab per station now. */
export default function BarOrdersPage() {
  redirect("/orders/pipeline/bar");
}

import { redirect } from "next/navigation";

/** Moved: the pipeline has a tab per station now. */
export default function KitchenOrdersPage() {
  redirect("/orders/pipeline/kitchen");
}

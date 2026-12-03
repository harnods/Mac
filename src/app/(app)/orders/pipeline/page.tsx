import { redirect } from "next/navigation";

/** The pipeline opens on the default station. */
export default function PipelineIndex() {
  redirect("/orders/pipeline/bar");
}

import { OrdersPipelinePage } from "../../pipeline-page";

export const dynamic = "force-dynamic";

export default async function StationPipelinePage({ params }: { params: Promise<{ station: string }> }) {
  const { station } = await params;
  return <OrdersPipelinePage station={station} />;
}

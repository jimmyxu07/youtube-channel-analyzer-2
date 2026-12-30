import { RetiredNotice } from "./RetiredNotice";
import type { NativeRouteProps } from "./registry";

// /youtube-analytics/ — no separate analytics page any more; the full public
// statistics come from the channel stats page, which this notice links to
// with its one action.
export default function YoutubeAnalyticsPage({ content, config }: NativeRouteProps) {
  return <RetiredNotice config={config as never} copy={content as never} />;
}

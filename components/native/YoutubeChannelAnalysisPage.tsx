import { RetiredNotice } from "./RetiredNotice";
import type { NativeRouteProps } from "./registry";

// /youtube-channel-analysis/ — the analysis work moved into the analyzer on
// the home page; this route serves the notice the plan drew: lede, the two
// prose notes in the reading column, links carried by the copy itself.
export default function YoutubeChannelAnalysisPage({ content, config }: NativeRouteProps) {
  return <RetiredNotice config={config as never} copy={content as never} />;
}

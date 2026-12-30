import { RetiredNotice } from "./RetiredNotice";
import type { NativeRouteProps } from "./registry";

// /youtube-subscriber-count/ — the tool now lives at /live-subscriber-count/;
// this route serves the notice the plan drew: lede, its action, the two
// prose notes in the reading column.
export default function YoutubeSubscriberCountPage({ content, config }: NativeRouteProps) {
  return <RetiredNotice config={config as never} copy={content as never} />;
}

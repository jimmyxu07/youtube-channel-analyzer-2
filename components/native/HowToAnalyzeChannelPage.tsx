import { RetiredNotice } from "./RetiredNotice";
import type { NativeRouteProps } from "./registry";

// /how-to-analyze-a-youtube-channel/ — the standalone guide is gone; the
// steps live beside the tool on the home page. This notice says so and its
// one action opens the analyzer.
export default function HowToAnalyzeChannelPage({ content, config }: NativeRouteProps) {
  return <RetiredNotice config={config as never} copy={content as never} />;
}

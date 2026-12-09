import { LegalDoc } from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

export default function CookiesPage({ content, config }: NativeRouteProps) {
  return <LegalDoc config={config as never} copy={content as never} />;
}

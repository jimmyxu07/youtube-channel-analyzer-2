// The money calculator's arithmetic, shared by the Worker (/api/estimate) and
// the worked-example table on /youtube-money-calculator/ so the page and the
// API always quote one RPM range. The Worker reads lib/rpm-bands.json
// directly (no TypeScript in the Worker bundle); this module is the TS half.
import bands from "./rpm-bands.json";

export const rpmBands = bands;

export type EstimateRange = {
  monthlyLow: number;
  monthlyHigh: number;
  yearlyLow: number;
  yearlyHigh: number;
};

export function estimateFor(views: number): EstimateRange {
  const monthlyLow = Math.round((views / 1000) * bands.low);
  const monthlyHigh = Math.round((views / 1000) * bands.high);
  return {
    monthlyLow,
    monthlyHigh,
    yearlyLow: monthlyLow * 12,
    yearlyHigh: monthlyHigh * 12,
  };
}

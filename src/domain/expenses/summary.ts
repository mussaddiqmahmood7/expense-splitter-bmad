import { formatCents, type Cents } from "../money";

/** One version of an expense, as the conflict view shows it. */
export type VersionSummary = {
  description: string;
  amountCents: Cents;
  date: string;
  payerName: string;
  participantNames: string[];
};

/** The lines shown for one version, in reading order (AD-8: both versions are shown, never silently overwritten). */
export function versionSummary(version: VersionSummary, symbol: string): string[] {
  return [
    version.description,
    `${symbol} ${formatCents(version.amountCents)}`,
    `Paid by ${version.payerName}`,
    `Date ${version.date}`,
    `Split between ${version.participantNames.join(", ")}`,
  ];
}

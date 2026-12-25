import type { ReferralGroup, ReferralOption } from '../types';

/** `heading` is short so that the list, with its buttons, fits beside the menu. */
export const REFERRAL_GROUPS: { group: ReferralGroup; title: string; heading: string }[] = [
  { group: 'reasons', title: 'Reasons for referral', heading: 'Reasons' },
  { group: 'reasonsGiven', title: 'Reasons given', heading: 'Reasons given' },
  { group: 'recommendations', title: 'Recommendations', heading: 'Recommendations' },
  { group: 'bases', title: 'Bases for recommendation', heading: 'Bases' },
];

/** The options for these codes. A code that has left the category list still gets an entry, so it is never hidden. */
export function optionsFor(codes: number[], options: ReferralOption[]): ReferralOption[] {
  return codes.map((code) => options.find((option) => option.code === code) ?? { code, label: `Code ${code}`, description: `Code ${code} (no longer in the list)` });
}

/** 2026-08-14 becomes Aug 14, 2026. The date has no time, so it is never moved to another time zone. */
export function dateLabel(date: string | null): string {
  if (!date) return '—';
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', dateStyle: 'medium' });
}

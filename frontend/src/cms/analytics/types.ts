/**
 * Visit statistics of the site, counted by the site itself: no outside service, no cookies, no stored
 * addresses. A visitor is a hash that changes every day, so visitors are counted per day: over a longer
 * period the number is the sum of the daily ones.
 */
export const PERIODS = [7, 30, 90, 365] as const;
export type Period = (typeof PERIODS)[number];

/** Days are calendar days in Bishkek. */
export const TIME_ZONE = 'Asia/Bishkek';

export type Totals = { views: number; visitors: number; files: number; applications: number };
export type DayPoint = { day: string; views: number; visitors: number }; // day: YYYY-MM-DD
export type ReportRow = { key: string; label: string; views: number; visitors: number };

export type AnalyticsReport = {
  period: Period;
  from: string; // first day, YYYY-MM-DD
  to: string; // today
  /** Day of the first visit ever counted; null when nothing has been counted yet. */
  since: string | null;
  totals: Totals;
  /** The same number of days right before `from`; null when counting began after that period started. */
  previous: Totals | null;
  /** Every day of the period, days without visits included. */
  series: DayPoint[];
  /** Up to 15 rows each, most views first. */
  pages: ReportRow[]; // key: site path; label: page title
  sources: ReportRow[]; // key: host the visitor came from, '' for a direct visit; moves within the site are left out
  languages: ReportRow[]; // key: ky | ru | en
  devices: ReportRow[]; // key: phone | tablet | desktop
  files: ReportRow[]; // key: path of the opened document; label: its file name
  missing: ReportRow[]; // key: address the site does not have
};

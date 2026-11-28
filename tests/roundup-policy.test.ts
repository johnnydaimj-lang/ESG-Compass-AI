import assert from "node:assert/strict";
import test from "node:test";
import { isPeriodicRoundupTitle } from "../lib/roundup-policy";

test("real weekly and monthly news compilations are not independent timeline events", () => {
  for (const title of ["ESG Today: Week in Review", "June 2023 monthly news summary", "Quarterly news digest: climate policy",
    "IFRS基金会2023年6月新闻月度汇总", "月度新闻汇总：可持续发展动态"]) assert.equal(isPeriodicRoundupTitle(title), true, title);
});
test("company reports, periodic scientific indicators and substantive announcements remain assessable", () => {
  for (const title of ["BASF Annual Report 2025", "2025年度可持续发展报告", "Monthly global temperature data sets a new record",
    "Quarterly climate risk assessment finds a specific change", "ISSB issues inaugural global sustainability disclosure standards",
    "Council formally adopts its one-year postponement"]) assert.equal(isPeriodicRoundupTitle(title), false, title);
});

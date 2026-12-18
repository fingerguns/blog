// Run with: npm test
// The changelog's contribution calendar: whole weeks, quartile shading,
// month labels, the views offered and the markup they render to.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calendarView,
  calendarViews,
  changelogCalendarHtml,
  countsByDay,
  levelFor,
  levelThresholds,
  todayET,
} from "./changelog-calendar.mjs";

test("countsByDay tallies commits per date and skips malformed ones", () => {
  assert.deepEqual(
    countsByDay([{ date: "2026-12-12" }, { date: "2026-12-12" }, { date: "2026-12-13" }, { date: "bad" }, null]),
    { "2026-12-12": 2, "2026-12-13": 1 }
  );
});

test("shading follows the quartiles of busy days, with 0 kept for none", () => {
  const t = levelThresholds([0, 1, 2, 3, 4, 5, 6, 7, 40]);
  assert.deepEqual(t, [2, 4, 6]);
  assert.equal(levelFor(0, t), 0);
  assert.equal(levelFor(1, t), 1);
  assert.equal(levelFor(3, t), 2);
  assert.equal(levelFor(6, t), 3);
  assert.equal(levelFor(40, t), 4);
  assert.deepEqual(levelThresholds([0, 0]), [0, 0, 0]);
});

test("a calendar year pads out to whole Sunday-to-Saturday weeks", () => {
  // 2026-01-01 is a Thursday; 2026-12-31 is a Thursday.
  const v = calendarView({ "2026-03-02": 3 }, { start: "2026-01-01", end: "2026-12-31", today: "2026-12-31" });
  assert.equal(v.days.length, v.weeks * 7);
  assert.equal(v.weeks, 53);
  assert.equal(v.days[0].date, "2025-12-28");
  assert.equal(v.days[0].shown, false, "days before the year are padding");
  assert.equal(v.days[4].date, "2026-01-01");
  assert.equal(v.days[4].shown, true);
  assert.equal(v.total, 3);
  const busy = calendarView(
    { "2026-03-02": 1, "2026-03-03": 2, "2026-03-04": 5, "2026-03-05": 20 },
    { start: "2026-01-01", end: "2026-12-31", today: "2026-12-31" }
  );
  const level = (date) => busy.days.find((d) => d.date === date).level;
  assert.deepEqual(["2026-03-01", "2026-03-02", "2026-03-04", "2026-03-05"].map(level), [0, 1, 3, 4]);
});

test("days after today are left blank and don't count", () => {
  const v = calendarView({ "2026-12-20": 9, "2026-12-01": 1 }, { start: "2026-01-01", end: "2026-12-31", today: "2026-12-14" });
  assert.equal(v.total, 1);
  assert.equal(v.days.find((d) => d.date === "2026-12-20").shown, false);
});

test("months are labelled where they start, dropping a cramped first month", () => {
  const v = calendarView({}, { start: "2025-12-15", end: "2026-12-14", today: "2026-12-14" });
  assert.equal(v.months[0].label, "Jan", "December's last two weeks are too narrow to label");
  assert.equal(v.months.at(-1).label, "Dec");
  assert.equal(v.months.length, 12);
  const y = calendarView({}, { start: "2026-01-01", end: "2026-12-31", today: "2026-12-31" });
  assert.deepEqual(y.months.map((m) => m.label).join(" "), "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec");
  assert.equal(y.months[0].week, 0);
});

test("views are the past year, then every year back to the first commit", () => {
  const views = calendarViews([{ date: "2024-05-01" }, { date: "2026-12-01" }], "2026-12-14");
  assert.deepEqual(views.map((v) => v.id), ["past-year", "2026", "2025", "2024"]);
  assert.equal(views[0].total, 1);
  assert.equal(views[3].total, 1);
});

test("the markup shows the past year first and hides the other views", () => {
  const html = changelogCalendarHtml([{ date: "2026-12-12" }, { date: "2026-12-12" }], "2026-12-14");
  assert.match(html, /<span data-cc-view="past-year">2 changes in the past year<\/span>/);
  assert.match(html, /data-cc-show="past-year" aria-pressed="true">Past year</);
  assert.match(html, /data-cc-show="2026" aria-pressed="false">2026</);
  assert.match(html, /class="changelog-calendar-view" data-cc-view="2026" hidden/);
  assert.match(html, /data-tip="2 changes on Dec 12, 2026"/);
  assert.match(html, /data-tip="No changes on Dec 13, 2026"/);
});

test("todayET is the New York date", () => {
  assert.equal(todayET(new Date("2026-12-15T03:00:00Z")), "2026-12-14");
});

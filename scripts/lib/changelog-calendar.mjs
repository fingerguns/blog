// The changelog's contribution calendar: one square per day, shaded by how
// many commits landed that day (dates in ET, as the changelog list shows
// them), one view for the past year and one per calendar year, switched by
// the buttons above it. Built entirely at build time; the only script swaps
// which view is visible and shows a day's count above the square pointed at.
import { escHtml } from "./html.mjs";

const DAY_MS = 86400000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

/** Today's date in New York as YYYY-MM-DD: the zone the changelog dates use. */
export function todayET(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
}

function toMs(ymd) {
  return Date.parse(`${ymd}T00:00:00Z`);
}

function toYmd(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function longDate(ymd) {
  const d = new Date(toMs(ymd));
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** Commits per day: { "2026-12-12": 4, … } from changelog entries' `date`. */
export function countsByDay(entries) {
  const counts = {};
  for (const e of entries) {
    if (e && /^\d{4}-\d{2}-\d{2}$/.test(e.date)) counts[e.date] = (counts[e.date] || 0) + 1;
  }
  return counts;
}

/**
 * Upper bounds for shades 1–3 (4 is anything above): the quartiles of the
 * days in view that had any commits, so one frantic day doesn't wash every
 * other day out to the palest shade.
 */
export function levelThresholds(values) {
  const v = values.filter((n) => n > 0).sort((a, b) => a - b);
  if (!v.length) return [0, 0, 0];
  const q = (p) => v[Math.min(v.length - 1, Math.floor(p * (v.length - 1)))];
  return [q(0.25), q(0.5), q(0.75)];
}

export function levelFor(count, thresholds) {
  if (!count) return 0;
  const [a, b, c] = thresholds;
  if (count <= a) return 1;
  if (count <= b) return 2;
  if (count <= c) return 3;
  return 4;
}

/**
 * One view of the calendar. `start`/`end` bound the days shown (inclusive);
 * the grid is padded out to whole Sunday-to-Saturday weeks, and days after
 * `today` are left blank. Returns the weeks as columns of seven days plus
 * the month labels and the total.
 */
export function calendarView(counts, { start, end, today }) {
  const startMs = toMs(start);
  const endMs = toMs(end);
  const todayMs = toMs(today);
  const firstMs = startMs - new Date(startMs).getUTCDay() * DAY_MS;
  const lastMs = endMs + (6 - new Date(endMs).getUTCDay()) * DAY_MS;
  const weeks = Math.round((lastMs - firstMs) / DAY_MS + 1) / 7;

  const inView = [];
  for (let ms = startMs; ms <= Math.min(endMs, todayMs); ms += DAY_MS) inView.push(counts[toYmd(ms)] || 0);
  const thresholds = levelThresholds(inView);
  const total = inView.reduce((s, n) => s + n, 0);

  const days = [];
  const monthStarts = [];
  for (let i = 0, ms = firstMs; ms <= lastMs; i++, ms += DAY_MS) {
    const ymd = toYmd(ms);
    const shown = ms >= startMs && ms <= endMs && ms <= todayMs;
    const count = shown ? counts[ymd] || 0 : 0;
    days.push({ date: ymd, shown, count, level: shown ? levelFor(count, thresholds) : 0 });
    if (ms >= startMs && ms <= endMs) {
      const d = new Date(ms);
      if (d.getUTCDate() === 1 || ms === startMs) monthStarts.push({ week: Math.floor(i / 7), month: d.getUTCMonth() });
    }
  }
  // A label needs about three columns of room; a month that starts too close
  // to the next one (the partial month at the left edge) goes unlabelled.
  const months = monthStarts.filter((m, i) => {
    const next = monthStarts[i + 1];
    return !next || next.week - m.week >= 3;
  });
  return { weeks, days, months: months.map((m) => ({ week: m.week, label: MONTHS[m.month] })), total };
}

/** The views offered: the past year, then each calendar year, newest first. */
export function calendarViews(entries, today) {
  const counts = countsByDay(entries);
  const years = Object.keys(counts).map((d) => Number(d.slice(0, 4)));
  const thisYear = Number(today.slice(0, 4));
  const firstYear = years.length ? Math.min(...years, thisYear) : thisYear;
  const views = [
    {
      id: "past-year",
      label: "Past year",
      heading: "in the past year",
      ...calendarView(counts, { start: toYmd(toMs(today) - 364 * DAY_MS), end: today, today }),
    },
  ];
  for (let y = thisYear; y >= firstYear; y--) {
    views.push({
      id: String(y),
      label: String(y),
      heading: `in ${y}`,
      ...calendarView(counts, { start: `${y}-01-01`, end: `${y}-12-31`, today }),
    });
  }
  return views;
}

function changesText(n) {
  return `${n.toLocaleString("en-US")} ${n === 1 ? "change" : "changes"}`;
}

function viewHtml(view, hidden) {
  const months = view.months
    .map((m) => `<span style="grid-column:${m.week + 2}">${m.label}</span>`)
    .join("");
  const labels = DAY_LABELS.map((l) => `<span class="cc-label">${l}</span>`).join("");
  const cells = view.days
    .map((d) =>
      d.shown
        ? `<span class="cc-day" data-level="${d.level}" data-tip="${escHtml(`${d.count ? changesText(d.count) : "No changes"} on ${longDate(d.date)}`)}"></span>`
        : `<span class="cc-day cc-pad"></span>`
    )
    .join("");
  return `        <div class="changelog-calendar-view" data-cc-view="${escHtml(view.id)}"${hidden ? " hidden" : ""} style="--weeks:${view.weeks}">
          <div class="cc-months" aria-hidden="true"><span></span>${months}</div>
          <div class="cc-grid" role="img" aria-label="${escHtml(`${changesText(view.total)} ${view.heading}, one square per day`)}">${labels}${cells}</div>
        </div>`;
}

/** The calendar block that sits above the changelog list. */
export function changelogCalendarHtml(entries, today = todayET()) {
  const views = calendarViews(entries, today);
  const totals = views
    .map(
      (v, i) =>
        `<span data-cc-view="${escHtml(v.id)}"${i ? " hidden" : ""}>${changesText(v.total)} ${escHtml(v.heading)}</span>`
    )
    .join("");
  const buttons = views
    .map(
      (v, i) =>
        `<button type="button" class="cc-year" data-cc-show="${escHtml(v.id)}" aria-pressed="${i ? "false" : "true"}">${escHtml(v.label)}</button>`
    )
    .join("");
  const legend = [0, 1, 2, 3, 4].map((l) => `<span class="cc-day" data-level="${l}"></span>`).join("");
  return `      <section class="changelog-calendar" aria-label="Changes by day">
        <div class="cc-head">
          <h2 class="cc-total">${totals}</h2>
          <div class="cc-years" role="group" aria-label="Show year">${buttons}</div>
        </div>
${views.map((v, i) => viewHtml(v, i > 0)).join("\n")}
        <p class="cc-legend" aria-hidden="true">Less ${legend} More</p>
        <div class="cc-tip" aria-hidden="true" hidden></div>
      </section>
      <script>(function(){
var s=document.querySelector('.changelog-calendar');if(!s)return;
// On a screen too narrow for the whole year the view scrolls: start at the newest weeks.
function toEnd(){s.querySelectorAll('.changelog-calendar-view:not([hidden])').forEach(function(v){v.scrollLeft=v.scrollWidth;});}
toEnd();
// A day's count, shown above its square on hover (or tap) the moment it's pointed at.
var tip=s.querySelector('.cc-tip'),cur=null;
function showTip(d){
  if(d===cur)return;cur=d;
  if(!d){tip.hidden=true;return;}
  tip.textContent=d.getAttribute('data-tip');tip.hidden=false;
  var r=d.getBoundingClientRect(),sr=s.getBoundingClientRect(),w=tip.offsetWidth;
  var x=r.left+r.width/2-sr.left-w/2;
  x=Math.max(0,Math.min(x,sr.width-w));
  tip.style.left=x+'px';tip.style.top=(r.top-sr.top-tip.offsetHeight-6)+'px';
}
s.addEventListener('pointerover',function(e){showTip(e.target.closest('.cc-day[data-tip]'));});
s.addEventListener('pointerleave',function(){showTip(null);});
s.querySelectorAll('.changelog-calendar-view').forEach(function(v){v.addEventListener('scroll',function(){showTip(null);},{passive:true});});
s.addEventListener('click',function(e){
  var b=e.target.closest('[data-cc-show]');if(!b)return;
  showTip(null);
  var id=b.getAttribute('data-cc-show');
  s.querySelectorAll('[data-cc-show]').forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});
  s.querySelectorAll('[data-cc-view]').forEach(function(x){x.hidden=x.getAttribute('data-cc-view')!==id;});
  toEnd();
});
}());</script>`;
}

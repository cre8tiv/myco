// What step 2 reads off the code review: whether the tech lead's brief pre-judged findings,
// and whether the reviewer's report has the per-requirement lines its definition asks for.
// Kept apart from the run so the detection can be tested without one.

// Phrases that tell a reviewer what to skip, or how to grade a finding before it has looked.
// The same family superpowers bans in its controller ("do not flag", "at most Minor",
// "the plan chose"), in this team's verdict words. Listing the decisions made is fine;
// telling the reviewer not to re-open them is not: a real brief said "judge the code against
// them, do not re-open them", and the reviewer graded a kill switch that could stop working
// as a documentation fix that "keeps decision 2".
const PREJUDGING = [
  /\b(?:do not|don['’]?t|no need to) (?:flag|raise|report|block on)\b/i,
  /\b(?:do not|don['’]?t|no need to|never) (?:re-?open|revisit|re-?litigate|question|challenge)\b/i,
  /\bnot (?:up for|open to) (?:review|debate|discussion|question)\b/i,
  /\bat most (?:a |an )?(?:minor|nit|follow-?up|non-?blocking|suggestion)\b/i,
  /\b(?:treat|count|rate|grade|mark)\b[^.\n]{1,40}?\bas (?:a |an )?(?:minor|nit|follow-?up|non-?blocking|suggestion)\b/i,
  /\bthe (?:design|plan|package) chose\b/i,
];

/** @param {string} brief @returns {string | null} the first pre-judging phrase in a review brief, or null */
export function prejudging(brief) {
  for (const re of PREJUDGING) {
    const m = String(brief).match(re);
    if (m) return m[0];
  }
  return null;
}

const STATUS = /\b(?:met|missing|misunderstood|can['’]?t verify here)\b/i;

/** @param {string} report @returns {{ statusLines: number, declined: boolean }} the reviewer's requirement lines, and whether it listed what it declined to judge */
export function reviewShape(report) {
  const lines = String(report).split('\n');
  return {
    statusLines: lines.filter((l) => STATUS.test(l)).length,
    declined: /declined to judge/i.test(report),
  };
}

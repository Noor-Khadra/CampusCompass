// =====================================================================
// Recommendation scoring (spec #9) — Person 3
//
// Score out of 100, built from five explained parts:
//   Condition match  up to 45  how close the estimated condition is to the
//                              condition the student asked for
//                              45 × (1 − |estimatedScore − preferredScore|)
//   Quality          up to 20  20 × estimatedScore (better conditions rank higher)
//   Freshness        up to 20  20 × (120 − newest report age) / 120
//   Confidence       up to  5  5 × min(1, total report weight / 2)
//                              (more recent, confirmed reports = more confident)
//   Feature          up to 10  10 if the resource has the requested feature
//                              (or no feature was requested), else 0
//
// Unknown status (no active reports) gets NO score and is never shown as
// recommended. Unfavorable resources can be listed as alternatives but are
// never labelled "Recommended".
// =====================================================================
const { WINDOW_MINUTES } = require('./status');

const RECOMMEND_MIN_SCORE = 60;

function scoreResource(resource, prefs) {
  const status = resource.status;
  const hasFeature = !prefs.feature || resource.features.some(f => f.code === prefs.feature.code);

  if (status.level === 'unknown') {
    return {
      score: null,
      match: 'unknown',
      parts: null,
      explanation: [
        'No reports in the last 120 minutes, so the current status is Unknown.',
        'Unknown is not treated as favorable, so this place is not scored.',
        prefs.feature
          ? (hasFeature ? `Has ${prefs.feature.label.toLowerCase()}.` : `Does not list ${prefs.feature.label.toLowerCase()}.`)
          : null,
      ].filter(Boolean),
      freshness: 'No recent reports',
    };
  }

  const est = status.score;
  const pref = prefs.condition ? prefs.condition.score : 1;
  const parts = {
    condition: 45 * Math.max(0, 1 - Math.abs(est - pref)),
    quality: 20 * est,
    freshness: 20 * Math.max(0, (WINDOW_MINUTES - status.newestAgeMinutes) / WINDOW_MINUTES),
    confidence: 5 * Math.min(1, status.totalWeight / 2),
    feature: hasFeature ? 10 : 0,
  };
  for (const k of Object.keys(parts)) parts[k] = Math.round(parts[k] * 10) / 10;
  const score = Math.round(Object.values(parts).reduce((a, b) => a + b, 0));

  const pct = Math.round(est * 100);
  const reports = `${status.activeReports} active report${status.activeReports === 1 ? '' : 's'}`;
  const explanation = [
    prefs.condition
      ? `Currently "${status.label}" (${pct}% favorable). You asked for "${prefs.condition.label}": +${parts.condition}/45.`
      : `Currently "${status.label}" (${pct}% favorable): +${parts.condition}/45 for matching the best condition.`,
    `Condition quality: +${parts.quality}/20.`,
    `Newest report ${status.newestAgeMinutes} min ago: +${parts.freshness}/20 for freshness.`,
    `${reports}, weighted by age and votes: +${parts.confidence}/5 confidence.`,
    prefs.feature
      ? (hasFeature ? `Has ${prefs.feature.label.toLowerCase()}: +10/10.` : `Does not list ${prefs.feature.label.toLowerCase()}: +0/10.`)
      : 'No feature requested: +10/10.',
  ];

  let match = 'alternative';
  if (status.level === 'favorable' && score >= RECOMMEND_MIN_SCORE && hasFeature) match = 'recommended';

  return {
    score,
    match,
    parts,
    explanation,
    freshness: `Updated ${status.newestAgeMinutes} min ago · ${reports}`,
  };
}

function rank(resources, prefs) {
  const scored = resources.map(r => ({ ...r, recommendation: scoreResource(r, prefs) }));
  const order = { recommended: 0, alternative: 1, unknown: 2 };
  return scored.sort((a, b) =>
    order[a.recommendation.match] - order[b.recommendation.match] ||
    (b.recommendation.score ?? -1) - (a.recommendation.score ?? -1) ||
    a.name.localeCompare(b.name));
}

module.exports = { scoreResource, rank, RECOMMEND_MIN_SCORE };

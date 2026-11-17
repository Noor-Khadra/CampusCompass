/* CampusCompass | Person 3 | Recommendation prototype
   IMPORTANT: This file uses SAMPLE DATA. It does not connect to MySQL yet.
   Person 2 will supply the authoritative current status for each resource.
   Our prototype formula awards up to 70 points for a suitable condition
   and up to 25 points for report freshness. Unfavorable conditions never
   qualify as Recommended, even when explicitly selected as a preference.
   A resource with Unknown status receives no score.
*/

const MAX_REPORT_AGE = 120; // minutes, shared project rule
const categories = {
  study: { name: 'Study area', options: ['Quiet', 'Moderate', 'Crowded'], good: ['Quiet'], fair: ['Moderate'] },
  printer: { name: 'Printer', options: ['Working', 'Low supplies', 'Out of order'], good: ['Working'], fair: ['Low supplies'] },
  cafeteria: { name: 'Cafeteria', options: ['Short wait', 'Moderate wait', 'Long wait'], good: ['Short wait'], fair: ['Moderate wait'] },
  lab: { name: 'Computer lab', options: ['Available', 'Busy', 'Full'], good: ['Available'], fair: ['Busy'] }
};

// Temporary campus examples, not live report results.
const sampleResources = [
  { id: 1, name: 'Jafet Library Reading Hall', category: 'study', location: 'Jafet Library', condition: 'Quiet', minutesAgo: 12 },
  { id: 2, name: 'Bechtel Study Lounge', category: 'study', location: 'Bechtel Building', condition: 'Moderate', minutesAgo: 26 },
  { id: 3, name: 'Science Complex Study Pods', category: 'study', location: 'Science Complex', condition: 'Quiet', minutesAgo: 68 },
  { id: 4, name: 'West Hall Study Hub', category: 'study', location: 'West Hall', condition: 'Crowded', minutesAgo: 20 },
  { id: 5, name: 'Jafet Quiet Corner', category: 'study', location: 'Jafet Library', condition: 'Quiet', minutesAgo: 160 },
  { id: 6, name: 'West Hall Printer', category: 'printer', location: 'West Hall', condition: 'Working', minutesAgo: 9 },
  { id: 7, name: 'Science Complex Printer', category: 'printer', location: 'Science Complex', condition: 'Low supplies', minutesAgo: 48 },
  { id: 8, name: 'Bechtel Printer', category: 'printer', location: 'Bechtel Building', condition: 'Out of order', minutesAgo: 18 },
  { id: 9, name: 'Main Cafeteria', category: 'cafeteria', location: 'Main Campus', condition: 'Short wait', minutesAgo: 11 },
  { id: 10, name: 'West Hall Café', category: 'cafeteria', location: 'West Hall', condition: 'Long wait', minutesAgo: 72 },
  { id: 11, name: 'Science Complex Computer Lab', category: 'lab', location: 'Science Complex', condition: 'Available', minutesAgo: 17 },
  { id: 12, name: 'Bechtel Computer Lab', category: 'lab', location: 'Bechtel Building', condition: 'Full', minutesAgo: 94 }
];

const byId = id => document.getElementById(id);
const categorySelect = byId('categorySelect');
const locationSelect = byId('locationSelect');
const preferenceSelect = byId('preferenceSelect');
const sortSelect = byId('sortSelect');
const list = byId('recommendationList');

function updateFilters() {
  const category = categorySelect.value;
  const places = [...new Set(sampleResources.filter(r => r.category === category).map(r => r.location))].sort();
  const previousLocation = locationSelect.value;
  locationSelect.replaceChildren(new Option('Any location', 'all'));
  places.forEach(place => locationSelect.add(new Option(place, place)));
  locationSelect.value = places.includes(previousLocation) ? previousLocation : 'all';

  const previousPreference = preferenceSelect.value;
  preferenceSelect.replaceChildren(new Option('Any condition', 'any'));
  categories[category].options.forEach(option => preferenceSelect.add(new Option(option, option)));
  // Default to the best condition, unless the student previously selected
  // a preference that still exists in this resource category.
  preferenceSelect.value = categories[category].options.includes(previousPreference) || previousPreference === 'any'
    ? previousPreference
    : categories[category].options[0];
}

function evaluate(resource, preference) {
  if (resource.minutesAgo == null || resource.minutesAgo > MAX_REPORT_AGE) {
    return { score: null, state: 'unknown', reason: 'No active observations from the last 120 minutes. Current status is Unknown.' };
  }

  const cat = categories[resource.category];
  const isGood = cat.good.includes(resource.condition);
  const isFair = cat.fair.includes(resource.condition);
  const matches = resource.condition === preference;
  let conditionPoints;
  if (preference === 'any') conditionPoints = isGood ? 70 : isFair ? 48 : 18;
  else if (!isGood && !isFair) conditionPoints = 18; // never promote a broken/full resource
  else conditionPoints = matches ? 70 : isGood ? 55 : 43;
  const freshnessPoints = Math.round(25 * (MAX_REPORT_AGE - resource.minutesAgo) / MAX_REPORT_AGE);
  const score = Math.max(0, Math.min(100, conditionPoints + freshnessPoints));
  const reason = `${resource.condition} reported ${resource.minutesAgo} min ago. ` +
    (preference === 'any' ? 'Ranked by resource condition and freshness.' : matches ? 'Matches your preferred condition.' : 'Does not exactly match your preferred condition.');
  return { score, state: isGood ? 'good' : isFair ? 'mid' : 'bad', reason };
}

function elt(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function renderCard(resource, ranking) {
  const card = elt('article', 'rec-card');
  const head = elt('div', `rec-card-top ${resource.category}`);
  const names = elt('div');
  names.append(elt('div', 'category-name', categories[resource.category].name), elt('h3', '', resource.name));
  const score = elt('div', `score-bubble ${ranking.score === null ? 'unknown' : ''}`);
  score.append(elt('strong', '', ranking.score === null ? '—' : String(ranking.score)), elt('small', '', ranking.score === null ? 'Unknown' : '/ 100'));
  head.append(names, score);

  const body = elt('div', 'rec-card-body');
  body.append(elt('p', 'card-location', `⌖  ${resource.location}`));
  const conditionLine = elt('div', 'condition-line');
  conditionLine.append(elt('span', `condition-tag ${ranking.state === 'good' ? '' : ranking.state}`, ranking.score === null ? 'Unknown' : resource.condition));
  if (ranking.score !== null) conditionLine.append(elt('span', 'freshness-tag', `Report ${resource.minutesAgo} min ago`));
  body.append(conditionLine, elt('p', 'explain', ranking.reason));

  const foot = elt('div', 'rec-card-bottom');
  const recommended = ranking.score !== null && ranking.score >= 70 && ranking.state !== 'bad';
  const label = ranking.score === null ? 'Unknown · check for updates' : recommended ? 'Recommended' : 'Alternative';
  foot.append(elt('span', `match-label ${ranking.score === null ? 'unknown' : !recommended ? 'alternative' : ''}`, label), elt('span', '', ranking.score === null ? 'Unverified condition' : 'Based on recent reports'));
  card.append(head, body, foot);
  return card;
}

function render() {
  const category = categorySelect.value;
  const location = locationSelect.value;
  const preference = preferenceSelect.value;
  let results = sampleResources.filter(r => r.category === category && (location === 'all' || r.location === location))
    .map(resource => ({ resource, ranking: evaluate(resource, preference) }));

  if (sortSelect.value === 'name') results.sort((a, b) => a.resource.name.localeCompare(b.resource.name));
  else if (sortSelect.value === 'fresh') results.sort((a, b) => a.resource.minutesAgo - b.resource.minutesAgo);
  else results.sort((a, b) => (b.ranking.score ?? -1) - (a.ranking.score ?? -1) || a.resource.name.localeCompare(b.resource.name));

  list.replaceChildren();
  if (!results.length) {
    const empty = elt('div', 'empty-results');
    empty.append(elt('strong', '', 'No resources match these filters.'), elt('span', '', 'Try a different location or category.'));
    list.append(empty);
  } else {
    results.forEach(({ resource, ranking }) => list.append(renderCard(resource, ranking)));
  }
  byId('resultCount').textContent = `${results.length} ${results.length === 1 ? 'resource' : 'resources'} found`;
}

categorySelect.addEventListener('change', () => { updateFilters(); render(); });
locationSelect.addEventListener('change', render);
preferenceSelect.addEventListener('change', render);
sortSelect.addEventListener('change', render);
byId('resetFilters').addEventListener('click', () => {
  categorySelect.value = 'study';
  updateFilters();
  locationSelect.value = 'all';
  preferenceSelect.value = 'Quiet';
  sortSelect.value = 'best';
  render();
});

updateFilters();
preferenceSelect.value = 'Quiet';
render();

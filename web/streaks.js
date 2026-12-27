// Finds connections in a viewing list. No DOM here, so node can test it.
//
// films:    [{title, year, series: [tag], credits: {cast: [[personId, character]]}}]
// viewings: [[filmIndex, "YYYY-MM-DD"]], oldest first. Positions below index this list.
// opts:     {gap: films allowed in between, hideSeries: bool, role: "cast"}

const sameSeries = (a, b) => a.series.some(tag => b.series.includes(tag));

// Films grouped so each group is one series. Only the films passed in are compared,
// so a crossover elsewhere in the diary cannot merge two unrelated runs.
function groupBySeries(films, ids) {
  let groups = [];
  for (const id of ids) {
    const hits = groups.filter(g => g.some(other => sameSeries(films[id], films[other])));
    groups = groups.filter(g => !hits.includes(g)).concat([[...hits.flat(), id]]);
  }
  return groups.map(g => g.sort((a, b) => ids.indexOf(a) - ids.indexOf(b)))
    .sort((a, b) => ids.indexOf(a[0]) - ids.indexOf(b[0]));
}

// One person recurring, never more than `gap` other films between appearances.
// With hideSeries, a whole series counts once. People with identical runs share a row.
function personStreaks({films, viewings}, {gap, hideSeries, role = "cast"}) {
  const seen = new Map();
  viewings.forEach(([film], at) => {
    for (const [person] of films[film].credits[role] || []) {
      if (!seen.has(person)) seen.set(person, []);
      seen.get(person).push(at);
    }
  });
  const rows = new Map();
  for (const [person, spots] of seen) {
    let run = [];
    spots.forEach((at, i) => {
      run.push(at);
      if (spots[i + 1] - at <= gap + 1) return;
      const ids = [...new Set(run.map(p => viewings[p][0]))];
      const groups = hideSeries ? groupBySeries(films, ids) : ids.map(id => [id]);
      if (groups.length > 1) {
        const key = run.join();
        if (rows.has(key)) rows.get(key).people.push(person);
        else rows.set(key, {people: [person], positions: run, groups, length: groups.length});
      }
      run = [];
    });
  }
  const span = r => r.positions.at(-1) - r.positions[0];
  return [...rows.values()].sort((a, b) =>
    b.length - a.length || span(a) - span(b) || b.positions[0] - a.positions[0]);
}

// Every pair of nearby viewings that shares somebody: [{from, to, people}]
function links({films, viewings}, {gap, hideSeries, role = "cast"}) {
  const out = [];
  viewings.forEach(([b], to) => {
    const here = new Set((films[b].credits[role] || []).map(c => c[0]));
    for (let from = Math.max(0, to - gap - 1); from < to; from++) {
      const a = viewings[from][0];
      if (a === b || (hideSeries && sameSeries(films[a], films[b]))) continue;
      const people = (films[a].credits[role] || []).map(c => c[0]).filter(p => here.has(p));
      if (people.length) out.push({from, to, people});
    }
  });
  return out;
}

// Runs where each film shares somebody with the next, not always the same person.
// Takes the longest, removes its viewings, repeats. Films never repeat in a chain.
function chains(data, opts, {min = 3, limit = 12} = {}) {
  const into = new Map();
  for (const link of links(data, opts)) {
    if (!into.has(link.to)) into.set(link.to, []);
    into.get(link.to).push(link);
  }
  const used = new Set(), out = [];
  while (out.length < limit) {
    const best = new Map();
    let top = null;
    data.viewings.forEach(([film], at) => {
      if (used.has(at)) return;
      let mine = {at, length: 1, start: at, films: new Set([film]), prev: null, link: null};
      for (const link of into.get(at) || []) {
        const prev = best.get(link.from);
        if (!prev || prev.films.has(film)) continue;
        if (prev.length + 1 > mine.length || (prev.length + 1 === mine.length && prev.start > mine.start))
          mine = {at, length: prev.length + 1, start: prev.start, prev, link, films: new Set(prev.films).add(film)};
      }
      best.set(at, mine);
      if (!top || mine.length > top.length ||
          (mine.length === top.length && at - mine.start <= top.at - top.start)) top = mine;
    });
    if (!top || top.length < min) break;
    const positions = [], joins = [];
    for (let n = top; n; n = n.prev) {
      positions.unshift(n.at);
      if (n.link) joins.unshift(n.link.people);
      used.add(n.at);
    }
    out.push({positions, joins, length: top.length});
  }
  return out;
}

if (typeof module !== "undefined") module.exports = {personStreaks, links, chains, groupBySeries};

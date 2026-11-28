/* Oathbound — the isle of Hallowmere.
 * Geography is canon: the island outline and territory borders are generated
 * from fixed seeds, so every playthrough shares the same map.
 * Borders are a Voronoi diagram of the territory sites, clipped to the coast.
 */
(function (OB) {
  'use strict';

  const W = 1000, H = 1300;

  const HOUSES = {
    halloran: { name: 'House Halloran', short: 'Halloran', sigil: 'The Golden Bell', color: '#b98a1e', seat: 'emberhold', region: 'heartvale' },
    corvane:  { name: 'House Corvane',  short: 'Corvane',  sigil: 'The Black Heron', color: '#2f5552', seat: 'heronmere', region: 'fenmarch' },
    thorne:   { name: 'House Thorne',   short: 'Thorne',   sigil: 'The Red Bramble', color: '#a3311d', seat: 'thornhold', region: 'highmoors' },
    merrow:   { name: 'House Merrow',   short: 'Merrow',   sigil: 'The Silver Eel',  color: '#4f7596', seat: 'merrowport', region: 'saltreach' },
    ostry:    { name: 'House Ostry',    short: 'Ostry',    sigil: 'The Grey Owl',    color: '#6c5a80', seat: 'owlspire', region: 'ashcliffs' },
    dunmore:  { name: 'House Dunmore',  short: 'Dunmore',  sigil: 'The Iron Key',    color: '#5d5b4e', seat: 'ironkey', region: 'gatelands' },
    player:   { name: 'Your Holding',   short: 'You',      sigil: 'Your Banner',     color: '#2446a6' },
    wild:     { name: 'The Crownfell',  short: 'Wild',     sigil: 'None',            color: '#7d7466' }
  };

  const REGIONS = {
    heartvale: { name: 'The Heartvale', label: [520, 875] },
    fenmarch:  { name: 'The Fenmarch',  label: [205, 690] },
    highmoors: { name: 'The Highmoors', label: [400, 175] },
    gatelands: { name: 'The Gatelands', label: [775, 250] },
    ashcliffs: { name: 'The Ashcliffs', label: [830, 690] },
    saltreach: { name: 'The Saltreach', label: [520, 1185] },
    crownfell: { name: 'The Crownfell', label: [520, 590] }
  };

  // income: gold per season. seat: the house's castle.
  const SITES = [
    { id: 'emberhold',  name: 'Emberhold',     region: 'heartvale', x: 455, y: 790, seat: true, income: 4 },
    { id: 'goldfield',  name: 'Goldfield',     region: 'heartvale', x: 625, y: 800, income: 3 },
    { id: 'bellford',   name: 'Bellford',      region: 'heartvale', x: 530, y: 930, income: 3 },
    { id: 'kestrel',    name: 'Kestrel Keep',  region: 'heartvale', x: 345, y: 690, income: 2 },

    { id: 'heronmere',  name: 'Heronmere',     region: 'fenmarch',  x: 175, y: 610, seat: true, income: 3 },
    { id: 'sedge',      name: 'Sedge Hall',    region: 'fenmarch',  x: 235, y: 815, income: 2 },
    { id: 'mirewatch',  name: 'Mirewatch',     region: 'fenmarch',  x: 175, y: 430, income: 2 },
    { id: 'brackwater', name: 'Brackwater',    region: 'fenmarch',  x: 325, y: 515, income: 2 },

    { id: 'thornhold',  name: 'Thornhold',     region: 'highmoors', x: 430, y: 255, seat: true, income: 3 },
    { id: 'redmoor',    name: 'Redmoor Tower', region: 'highmoors', x: 290, y: 330, income: 2 },
    { id: 'cairnwick',  name: 'Cairnwick',     region: 'highmoors', x: 565, y: 185, income: 2 },
    { id: 'greystone',  name: 'Greystone',     region: 'highmoors', x: 470, y: 420, income: 2 },

    { id: 'ironkey',    name: 'Ironkey',       region: 'gatelands', x: 735, y: 315, seat: true, income: 3 },
    { id: 'pikeholt',   name: 'Pikeholt',      region: 'gatelands', x: 850, y: 430, income: 2 },
    { id: 'highpass',   name: 'Highpass',      region: 'gatelands', x: 640, y: 440, income: 2 },

    { id: 'owlspire',   name: 'Owlspire',      region: 'ashcliffs', x: 835, y: 610, seat: true, income: 3 },
    { id: 'lanternfall',name: 'Lanternfall',   region: 'ashcliffs', x: 700, y: 610, income: 2 },
    { id: 'cinderholt', name: 'Cinderholt',    region: 'ashcliffs', x: 790, y: 790, income: 2 },

    { id: 'merrowport', name: 'Merrowport',    region: 'saltreach', x: 615, y: 1085, seat: true, income: 4 },
    { id: 'gullhaven',  name: 'Gullhaven',     region: 'saltreach', x: 440, y: 1075, income: 3 },
    { id: 'tidecrest',  name: 'Tidecrest',     region: 'saltreach', x: 770, y: 960, income: 2 },
    { id: 'weirmouth',  name: 'Weirmouth',     region: 'saltreach', x: 300, y: 960, income: 2 },

    { id: 'crownfell',  name: 'The Crownfell', region: 'crownfell', x: 525, y: 610, income: 0, wild: true }
  ];

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function islandPolygon() {
    const rnd = mulberry32(1187);
    const ph = Array.from({ length: 6 }, () => rnd() * Math.PI * 2);
    const pts = [];
    const N = 140, cx = 505, cy = 650, rx = 462, ry = 600;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      let r = 1
        + 0.055 * Math.sin(3 * a + ph[0])
        + 0.035 * Math.sin(5 * a + ph[1])
        + 0.022 * Math.sin(8 * a + ph[2])
        + 0.012 * Math.sin(13 * a + ph[3])
        + 0.007 * Math.sin(23 * a + ph[4]);
      // a sheltered bay on the south-west coast, by Weirmouth
      const bay = Math.exp(-Math.pow((a - 2.35) / 0.12, 2));
      r -= 0.09 * bay;
      pts.push([cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a)]);
    }
    return pts;
  }

  function inside(pt, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }

  // Keep points p with a*x + b*y <= c. tags[k] labels the edge poly[k] -> poly[k+1].
  function clipHalf(poly, tags, a, b, c, tagNew) {
    const out = [], outTags = [];
    const n = poly.length;
    for (let k = 0; k < n; k++) {
      const P = poly[k], Q = poly[(k + 1) % n], tag = tags[k];
      const fP = a * P[0] + b * P[1] - c, fQ = a * Q[0] + b * Q[1] - c;
      const inP = fP <= 0, inQ = fQ <= 0;
      const cross = () => { const t = fP / (fP - fQ); return [P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]; };
      if (inP && inQ) { out.push(P); outTags.push(tag); }
      else if (inP && !inQ) { out.push(P); outTags.push(tag); out.push(cross()); outTags.push(tagNew); }
      else if (!inP && inQ) { out.push(cross()); outTags.push(tag); }
    }
    return { poly: out, tags: outTags };
  }

  function build() {
    const coast = islandPolygon();
    const cells = {};
    const adj = {};
    SITES.forEach(s => { adj[s.id] = new Set(); });
    SITES.forEach((s, i) => {
      let poly = [[-50, -50], [W + 50, -50], [W + 50, H + 50], [-50, H + 50]];
      let tags = [-1, -1, -1, -1];
      SITES.forEach((o, j) => {
        if (i === j) return;
        const a = o.x - s.x, b = o.y - s.y;
        const mx = (o.x + s.x) / 2, my = (o.y + s.y) / 2;
        const r = clipHalf(poly, tags, a, b, a * mx + b * my, j);
        poly = r.poly; tags = r.tags;
      });
      cells[s.id] = poly;
      for (let k = 0; k < poly.length; k++) {
        const j = tags[k];
        if (j < 0) continue;
        const P = poly[k], Q = poly[(k + 1) % poly.length];
        const len = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
        // a shared border counts only if a real stretch of it lies on land
        let onLand = 0;
        for (let t = 0.1; t < 0.95; t += 0.2) {
          if (inside([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])], coast)) onLand++;
        }
        if (len > 22 && onLand >= 2) { adj[s.id].add(SITES[j].id); adj[SITES[j].id].add(s.id); }
      }
    });
    const adjacency = {};
    Object.keys(adj).forEach(k => { adjacency[k] = [...adj[k]].sort(); });
    return { coast, cells, adjacency };
  }

  const geo = build();

  OB.MAP = {
    W, H, HOUSES, REGIONS, SITES,
    coast: geo.coast, cells: geo.cells, adjacency: geo.adjacency,
    site(id) { return SITES.find(s => s.id === id); },
    mulberry32
  };
})(globalThis.OB = globalThis.OB || {});

// Modèles de dessin : chaque modèle est découpé en étapes.
// Une étape = { t: texte du guide, g: traits de construction (pointillés), d: traits définitifs }.
// Tout est dessiné dans un carré de 100 x 100.
// Le coloriage = tous les traits définitifs ; la leçon = les étapes une par une.
(() => {
  const PI = Math.PI;

  // ----- formes (Path2D) -----
  const sh = {
    c: (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, PI * 2); return p; },
    e: (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, PI * 2); return p; },
    p: d => new Path2D(d),
    poly: (pts, close = true) => {
      const p = new Path2D(); p.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
      if (close) p.closePath(); return p;
    },
    rr: (x, y, w, h, r = 0) => {
      const p = new Path2D();
      if (r && p.roundRect) p.roundRect(x, y, w, h, r); else p.rect(x, y, w, h);
      return p;
    },
    l: (x1, y1, x2, y2) => { const p = new Path2D(); p.moveTo(x1, y1); p.lineTo(x2, y2); return p; },
    // nuage de bosses (feuillage, nuages)
    cloud: (cx, cy, rx, ry, n, b) => {
      const p = new Path2D();
      for (let i = 0; i <= n; i++) {
        const a = i / n * PI * 2, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
        if (!i) { p.moveTo(x, y); continue; }
        const am = (i - .5) / n * PI * 2;
        p.quadraticCurveTo(cx + Math.cos(am) * (rx + b), cy + Math.sin(am) * (ry + b), x, y);
      }
      p.closePath(); return p;
    },
    star: (x, y, r) => {
      const pts = [];
      for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * .45 : r; pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      return sh.poly(pts);
    },
  };
  // ----- outils de dessin -----
  const D = (c, ...ps) => { for (const p of ps.flat()) c.stroke(p); };
  // dessine fn seulement EN DEHORS des formes données (pour qu'un trait passe "derrière")
  const out = (c, shapes, fn) => {
    c.save();
    for (const s of shapes) { const p = new Path2D(); p.rect(-500, -500, 1100, 1100); p.addPath(s); c.clip(p, 'evenodd'); }
    fn(); c.restore();
  };
  // dessine fn seulement DANS la forme
  const inn = (c, shape, fn) => { c.save(); c.clip(shape); fn(); c.restore(); };
  // symétrie gauche / droite
  const mir = (c, fn) => { fn(); c.save(); c.translate(100, 0); c.scale(-1, 1); fn(); c.restore(); };
  const frame = sh.rr(1, 1, 98, 98, 4);
  const sun = (x, y, r) => [sh.c(x, y, r), ...Array.from({ length: 8 }, (_, i) => {
    const a = i * PI / 4; return sh.l(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2), x + Math.cos(a) * (r + 5.5), y + Math.sin(a) * (r + 5.5));
  })];
  const flowerSmall = (x, y, r = 2) => [sh.c(x, y, r), ...Array.from({ length: 5 }, (_, i) => {
    const a = i * PI * 2 / 5 - PI / 2; return sh.c(x + Math.cos(a) * r * 2, y + Math.sin(a) * r * 2, r);
  })];
  const cloudSmall = (x, y, w) => sh.p(`M${x} ${y} q0 -${w * .35} ${w * .3} -${w * .3} q${w * .1} -${w * .3} ${w * .4} -${w * .15} q${w * .3} -${w * .1} ${w * .3} ${w * .25} q${w * .15} ${w * .15} -${w * .05} ${w * .2} Z`);
  const hline = (y, x1 = 20, x2 = 80) => sh.l(x1, y, x2, y);
  const vline = (x, y1 = 10, y2 = 90) => sh.l(x, y1, x, y2);

  const MODELS = [];
  const add = (id, name, cat, steps) => MODELS.push({ id, name, cat, steps });

  // =================== ANIMAUX ===================
  {
    const head = sh.c(50, 40, 20);
    const body = sh.e(50, 77, 19, 16);
    const footL = sh.e(41, 92, 6, 3.5), footR = sh.e(59, 92, 6, 3.5);
    const belly = sh.e(50, 79, 9, 10);
    add('cat', 'Chat', 'Animaux', [
      { t: 'Commence par un cercle pour la tête. Trace aussi une croix légère au milieu : elle t\'aidera à placer les yeux et le nez.',
        g: c => D(c, vline(50, 16, 64), hline(40, 26, 74)), d: c => D(c, head) },
      { t: 'Les oreilles : deux triangles posés en haut du cercle, un peu écartés. Dessine un plus petit triangle à l\'intérieur de chacun.',
        d: c => { out(c, [head], () => D(c, sh.poly([33, 30, 31, 7, 47, 21], false), sh.poly([67, 30, 69, 7, 53, 21], false)));
          D(c, sh.poly([35.5, 25, 34, 13, 43, 21.5]), sh.poly([64.5, 25, 66, 13, 57, 21.5])); } },
      { t: 'Le visage : deux yeux en ovale posés sur la ligne horizontale, de chaque côté de la ligne verticale. Le nez est un petit triangle juste sous la croix, et la bouche fait un « w ».',
        d: c => D(c, sh.e(42, 37, 4, 5), sh.e(58, 37, 4, 5), sh.e(42, 38, 1.6, 3), sh.e(58, 38, 1.6, 3),
          sh.poly([47.5, 45, 52.5, 45, 50, 48]), sh.p('M50 48 Q50 52 46 51 M50 48 Q50 52 54 51')) },
      { t: 'Les moustaches : deux ou trois traits de chaque côté, qui partent des joues vers l\'extérieur. Fais-les d\'un seul geste, bien vite : elles seront plus légères.',
        d: c => mir(c, () => D(c, sh.l(42, 46, 26, 43), sh.l(42, 48, 26, 49))) },
      { t: 'Le corps : un grand ovale sous la tête, plus large que haut. Ajoute un ovale plus petit pour le ventre et deux petits ovales pour les pattes avant.',
        d: c => { out(c, [head, footL, footR], () => D(c, body)); out(c, [footL, footR], () => D(c, belly)); D(c, footL, footR); } },
      { t: 'La queue s\'enroule sur le côté comme un grand « J » à l\'envers. Termine avec un cadre et une petite lune.',
        d: c => { out(c, [body], () => D(c, sh.p('M64 86 C88 88 92 60 82 52 C78 49 76 53 79 56 C85 66 80 81 64 80')));
          D(c, frame, sh.p('M12 8 A9 9 0 1 0 22 22 A7 7 0 1 1 12 8 Z'), sh.star(85, 15, 4), sh.star(10, 40, 2.5)); } },
    ]);
  }
  {
    const body = sh.e(50, 55, 26, 32);
    const eyeL = sh.c(39, 42, 10), eyeR = sh.c(61, 42, 10);
    const belly = sh.e(50, 72, 12, 13);
    add('owl', 'Hibou', 'Animaux', [
      { t: 'Un grand ovale pour le corps, un peu comme un œuf. Trace une ligne verticale au milieu : le hibou est symétrique.',
        g: c => D(c, vline(50, 18, 92)), d: c => D(c, body) },
      { t: 'Deux grands cercles pour les yeux, côte à côte en haut du corps : ils se touchent presque. Dedans, un cercle plus petit et la pupille.',
        g: c => D(c, hline(42, 18, 82)), d: c => D(c, eyeL, eyeR, sh.c(39, 42, 5), sh.c(61, 42, 5), sh.c(40, 41, 2), sh.c(62, 41, 2)) },
      { t: 'Le bec : un petit triangle pointé vers le bas, entre les yeux. Puis les aigrettes : deux pointes sur le haut de la tête.',
        d: c => { D(c, sh.poly([46, 51, 54, 51, 50, 59])); out(c, [body], () => mir(c, () => D(c, sh.poly([31, 37, 26, 13, 41, 27], false)))); } },
      { t: 'Les ailes : deux grandes virgules contre les côtés du corps.',
        d: c => mir(c, () => D(c, sh.p('M31 49 Q22 66 33 82 Q41 66 31 49 Z'))) },
      { t: 'Le ventre : un ovale au milieu, décoré de petits « v » en rangées pour faire les plumes.',
        d: c => { D(c, belly); for (const [x, y] of [[44, 66], [50, 66], [56, 66], [47, 72], [53, 72], [44, 78], [50, 78], [56, 78]]) D(c, sh.p(`M${x - 2} ${y} L${x} ${y + 2} L${x + 2} ${y}`)); } },
      { t: 'Pose-le sur une branche, avec ses petites pattes. Ajoute la lune et quelques étoiles : c\'est la nuit !',
        d: c => { const br = sh.p('M6 90 Q50 86 94 91 L94 96 Q50 92 6 96 Z');
          D(c, br); mir(c, () => out(c, [body], () => D(c, sh.p('M38 82 q1 6 2.5 0 q1 6 2.5 0 q1 6 2.5 0'))));
          D(c, frame, sh.p('M80 8 A9 9 0 1 0 90 22 A7 7 0 1 1 80 8 Z'), sh.star(12, 14, 3), sh.star(20, 30, 2), sh.star(88, 40, 2.5)); } },
    ]);
  }
  {
    const body = sh.e(44, 50, 25, 15);
    add('fish', 'Poisson', 'Animaux', [
      { t: 'Un ovale allongé pour le corps, couché à l\'horizontale.', g: c => D(c, hline(50, 14, 90)), d: c => D(c, body) },
      { t: 'La queue : une forme en « V » couché, collée à droite du corps.', d: c => out(c, [body], () => D(c, sh.poly([65, 42, 86, 33, 81, 50, 86, 67, 65, 58], false))) },
      { t: 'L\'œil (un cercle dans un cercle), la bouche, et un arc pour la ligne des ouïes.',
        d: c => D(c, sh.c(30, 46, 4), sh.c(30.5, 46, 1.6), sh.p('M21 52 Q23 55 26 53'), sh.p('M36 38 Q41 50 36 62')) },
      { t: 'Les nageoires : une grande sur le dos, une petite en dessous.',
        d: c => out(c, [body], () => D(c, sh.poly([36, 37, 46, 25, 57, 38], false), sh.poly([42, 63, 48, 73, 55, 62], false))) },
      { t: 'Les écailles : des petits arcs en rangées. Puis des bulles qui montent.',
        d: c => { for (const [x, y] of [[47, 44], [55, 44], [51, 51], [59, 51], [47, 57], [55, 57]]) D(c, sh.p(`M${x} ${y - 3.5} Q${x + 4} ${y} ${x} ${y + 3.5}`));
          D(c, sh.c(18, 30, 3), sh.c(13, 20, 2.2), sh.c(19, 11, 1.6)); } },
      { t: 'Le décor : des algues qui ondulent et du sable au fond. Un cadre, et c\'est prêt !',
        d: c => { let w = 'M1 90'; for (let x = 1; x < 97; x += 8) w += ` Q${x + 4} 86 ${x + 8} 90`;
          D(c, frame, sh.p(w + ' L99 90'), sh.p('M8 90 C2 80 14 74 6 64 C16 72 10 82 13 90'), sh.p('M88 90 C82 80 94 74 86 64 C96 72 90 82 93 90'), sh.c(70, 94, 1.5), sh.c(30, 95, 1)); } },
    ]);
  }
  {
    const body = sh.e(50, 53, 3.3, 22), head = sh.c(50, 27, 4.5);
    const up = sh.p('M52 42 C70 8 97 5 93 30 C91 46 70 50 52 50 Z');
    const low = sh.p('M52 53 C76 49 94 62 86 80 C79 93 60 82 52 60 Z');
    add('butterfly', 'Papillon', 'Animaux', [
      { t: 'Trace une ligne verticale bien droite au milieu : ton papillon sera symétrique. Dessine le corps (un ovale fin) et la tête (un petit cercle).',
        g: c => D(c, vline(50, 5, 95)), d: c => { out(c, [head], () => D(c, body)); D(c, head); } },
      { t: 'Les ailes du haut : deux grandes gouttes qui partent du corps, une de chaque côté. Essaie de les faire pareilles !',
        g: c => D(c, hline(30, 5, 95)), d: c => mir(c, () => out(c, [body], () => D(c, up))) },
      { t: 'Les ailes du bas, plus petites et plus arrondies, juste en dessous.', d: c => mir(c, () => out(c, [body], () => D(c, low))) },
      { t: 'Les antennes : deux traits courbes avec une petite boule au bout.', d: c => mir(c, () => out(c, [head], () => D(c, sh.p('M51 25 Q56 12 62 9'), sh.c(63.5, 8.5, 1.8)))) },
      { t: 'Décore les ailes avec des ronds : ce que tu fais d\'un côté, refais-le de l\'autre.',
        d: c => mir(c, () => D(c, sh.c(79, 25, 6.5), sh.c(79, 25, 3), sh.c(66, 38, 3), sh.c(74, 70, 5.5), sh.c(63, 62, 2.5), sh.c(82, 61, 2))) },
    ]);
  }
  {
    const shell = sh.p('M18 66 Q18 30 50 30 Q82 30 82 66 Z');
    const rim = sh.rr(15, 64, 70, 6, 3);
    const head = sh.e(89, 57, 8, 7);
    const legs = [sh.rr(24, 66, 11, 16, 4), sh.rr(64, 66, 11, 16, 4)];
    add('turtle', 'Tortue', 'Animaux', [
      { t: 'La carapace : un grand demi-cercle posé sur une bande arrondie.', g: c => D(c, hline(66, 10, 90)), d: c => { out(c, [rim], () => D(c, shell)); D(c, rim); } },
      { t: 'Les motifs : un hexagone (6 côtés) au milieu de la carapace, puis des traits qui partent de chaque coin vers le bord.',
        d: c => inn(c, shell, () => { const pts = []; for (let i = 0; i < 6; i++) { const a = i * PI / 3; pts.push(50 + Math.cos(a) * 11, 49 + Math.sin(a) * 10); }
          D(c, sh.poly(pts)); for (let i = 0; i < 6; i++) { const a = i * PI / 3; D(c, sh.l(50 + Math.cos(a) * 11, 49 + Math.sin(a) * 10, 50 + Math.cos(a) * 45, 49 + Math.sin(a) * 40)); } }) },
      { t: 'La tête ronde sort à droite, les pattes dépassent sous la carapace, et une petite queue pointue à gauche.',
        d: c => { out(c, [shell, rim], () => D(c, head, sh.poly([17, 65, 7, 68, 17, 69], false))); out(c, [rim], () => D(c, legs)); } },
      { t: 'L\'œil, un sourire, le sol avec de l\'herbe. Un soleil et un cadre pour finir.',
        d: c => { D(c, sh.c(91, 55, 1.4), sh.p('M88 60.5 Q92 62.5 95 59.5'), frame, sun(15, 15, 6));
          out(c, legs, () => D(c, sh.l(1, 82, 99, 82))); for (const x of [8, 45, 55, 90]) D(c, sh.p(`M${x} 82 l-1.5 -4 M${x + 2} 82 l0 -5 M${x + 4} 82 l1.5 -4`)); D(c, flowerSmall(85, 90, 1.6), flowerSmall(18, 91, 1.6)); } },
    ]);
  }

  // =================== NATURE ===================
  {
    const petals = Array.from({ length: 8 }, (_, i) => { const a = i * PI / 4; return sh.e(50 + Math.cos(a) * 13, 32 + Math.sin(a) * 13, 8.5, 4.8, a); });
    const rim = sh.rr(33, 77, 34, 5);
    add('flower', 'Fleur', 'Nature', [
      { t: 'Un petit cercle pour le cœur de la fleur. Trace un grand cercle léger autour : tes pétales s\'arrêteront là.',
        g: c => D(c, sh.c(50, 32, 22)), d: c => D(c, sh.c(50, 32, 7)) },
      { t: 'Les pétales : commence par haut, bas, gauche, droite (comme une croix), puis ajoute ceux entre deux. Ils se chevauchent un peu, c\'est normal.',
        g: c => D(c, vline(50, 8, 56), hline(32, 26, 74)), d: c => D(c, petals) },
      { t: 'La tige descend en se courbant un peu, avec deux feuilles en forme d\'amande.',
        d: c => { out(c, [rim], () => D(c, sh.p('M50 53.5 Q46 64 50 79'))); D(c, sh.p('M48.5 62 Q36 52 30 58 Q38 68 48.5 62'), sh.p('M48.5 68 Q62 58 70 63 Q62 74 48.5 68')); } },
      { t: 'Le pot : un rectangle pour le bord, et un trapèze (plus étroit en bas) dessous.', d: c => D(c, rim, sh.poly([36, 82, 64, 82, 60, 96, 40, 96]), sh.c(50, 89, 3)) },
      { t: 'Des petites fleurs tout autour, et un cadre.', d: c => D(c, frame, flowerSmall(15, 15), flowerSmall(85, 18), flowerSmall(82, 45), flowerSmall(16, 50)) },
    ]);
  }
  {
    const fol = sh.cloud(50, 34, 26, 19, 11, 7);
    const trunk = sh.p('M44 86 Q47 66 46 52 L38 42 L41 40 L49 49 L50 38 L53 38 L53 49 L60 40 L63 42 L55 52 Q53 66 56 86 Z');
    add('tree', 'Arbre', 'Nature', [
      { t: 'Le feuillage : un gros nuage fait de bosses, plus large que haut. Fais les bosses de tailles un peu différentes, ce sera plus naturel.',
        g: c => D(c, sh.e(50, 34, 26, 19)), d: c => D(c, fol) },
      { t: 'Le tronc part sous le feuillage. Il est plus large en bas, et se sépare en branches en « Y » qui disparaissent dans les feuilles.',
        g: c => D(c, vline(50, 30, 90)), d: c => out(c, [fol], () => D(c, trunk)) },
      { t: 'Le sol : une colline douce qui passe derrière le tronc.', d: c => out(c, [trunk], () => D(c, sh.p('M1 84 Q30 76 60 84 Q80 88 99 82'))) },
      { t: 'Des pommes dans l\'arbre et une balançoire accrochée à une branche.',
        d: c => { D(c, [[36, 26], [58, 22], [66, 38], [42, 40], [30, 38]].map(([x, y]) => sh.c(x, y, 2.6)));
          out(c, [fol], () => D(c, sh.l(64, 40, 64, 72), sh.l(74, 40, 74, 72))); D(c, sh.rr(61, 72, 16, 3, 1)); } },
      { t: 'Le ciel : un soleil et deux oiseaux (des petits « v » arrondis). Ajoute des fleurs dans l\'herbe et un cadre.',
        d: c => D(c, frame, sun(87, 12, 5), sh.p('M10 14 Q13 10 16 14 Q19 10 22 14'), sh.p('M20 22 Q22 19.5 24 22 Q26 19.5 28 22'),
          flowerSmall(15, 91, 1.6), flowerSmall(80, 92, 1.6), flowerSmall(28, 94, 1.4)) },
    ]);
  }
  {
    const cap = sh.p('M14 52 C14 26 30 14 50 14 C70 14 86 26 86 52 Q50 60 14 52 Z');
    const stem = sh.p('M36 54 Q33 74 31 86 L69 86 Q67 74 64 54 Z');
    add('mushroom', 'Champignon', 'Nature', [
      { t: 'Le chapeau : une grande demi-lune arrondie, avec le dessous un peu bombé.', g: c => D(c, vline(50, 8, 92)), d: c => D(c, cap) },
      { t: 'Le pied : une forme un peu plus large en bas, qui part sous le chapeau.', d: c => out(c, [cap], () => D(c, stem)) },
      { t: 'Des ronds de tailles différentes sur le chapeau. Ceux qui touchent le bord sont coupés.',
        d: c => inn(c, cap, () => D(c, sh.c(30, 36, 5), sh.c(50, 25, 6), sh.c(70, 36, 5), sh.c(42, 46, 3.5), sh.c(60, 46, 3.5), sh.c(15, 46, 4), sh.c(85, 46, 4))) },
      { t: 'Une porte arrondie et une fenêtre ronde : c\'est la maison d\'un lutin !',
        d: c => D(c, sh.p('M44 86 L44 76 Q50 68 56 76 L56 86'), sh.c(54, 79, .8), sh.c(50, 63, 3.5), sh.l(46.5, 63, 53.5, 63), sh.l(50, 59.5, 50, 66.5)) },
      { t: 'L\'herbe, des fleurs, des petits cailloux et un cadre. Invente d\'autres détails si tu veux !',
        d: c => { out(c, [stem], () => D(c, sh.p('M1 86 Q50 84 99 87'))); D(c, frame, flowerSmall(15, 78, 1.8), flowerSmall(86, 76, 1.8), sh.e(22, 92, 3, 2), sh.e(78, 93, 2.5, 1.6),
          sh.l(8, 86, 7, 81), sh.l(10, 86, 10, 80), sh.l(92, 87, 93, 82), sh.l(94, 87, 96, 83)); } },
    ]);
  }

  // =================== OBJETS & LIEUX ===================
  {
    const walls = sh.rr(25, 51, 45, 31), roof = sh.poly([19, 51, 47.5, 24, 76, 51]);
    const fol = sh.c(85, 53, 11), trunk = sh.rr(82, 62, 6, 21);
    add('house', 'Maison', 'Objets & lieux', [
      { t: 'Les murs : un grand rectangle. Garde les côtés bien droits et parallèles.', g: c => D(c, hline(82, 5, 95)), d: c => D(c, walls) },
      { t: 'Le toit : un triangle qui dépasse un peu de chaque côté. La cheminée sort du toit, et une petite fenêtre ronde au grenier.',
        g: c => D(c, vline(47.5, 15, 82)), d: c => D(c, roof, sh.poly([59, 34.9, 59, 26, 66, 26, 66, 41.5], false), sh.c(47.5, 40, 4)) },
      { t: 'La porte et les fenêtres. Astuce : les deux fenêtres sont à la même hauteur — trace une ligne légère pour les aligner.',
        g: c => D(c, hline(56, 20, 75), hline(65, 20, 75)),
        d: c => { D(c, sh.rr(42, 64, 11, 18), sh.c(51, 73, .9)); for (const x of [29, 57]) D(c, sh.rr(x, 56, 9, 9), sh.l(x + 4.5, 56, x + 4.5, 65), sh.l(x, 60.5, x + 9, 60.5)); } },
      { t: 'Le sol passe derrière la maison. Ajoute un chemin et un arbre (un rond sur un rectangle).',
        d: c => { out(c, [walls, trunk], () => D(c, sh.p('M1 84 Q50 78 99 86'))); D(c, sh.p('M42 82 Q40 90 34 99'), sh.p('M53 82 Q57 90 64 99'));
          out(c, [fol], () => D(c, trunk)); D(c, fol, sh.c(80, 50, 1.6), sh.c(89, 55, 1.6), sh.c(84, 46, 1.6)); } },
      { t: 'Le ciel : un soleil, un nuage, et des fleurs devant la maison. Un cadre pour finir.',
        d: c => D(c, frame, sun(85, 14, 6), cloudSmall(12, 26, 22), flowerSmall(10, 90, 1.6), flowerSmall(20, 93, 1.6), flowerSmall(74, 92, 1.6)) },
    ]);
  }
  {
    const wL = sh.c(30, 70, 9), wR = sh.c(72, 70, 9);
    const body = sh.p('M10 64 Q10 52 22 51 L80 51 Q91 52 91 63 L91 68 Q91 70 89 70 L12 70 Q10 70 10 68 Z');
    add('car', 'Voiture', 'Objets & lieux', [
      { t: 'Commence par les deux roues : deux cercles de la même taille, bien alignés sur une ligne (la route). Un petit cercle au centre de chacun.',
        g: c => D(c, hline(79, 5, 95)), d: c => D(c, wL, wR, sh.c(30, 70, 4), sh.c(72, 70, 4)) },
      { t: 'La carrosserie : un long rectangle aux coins arrondis, qui passe derrière les roues.', d: c => out(c, [wL, wR], () => D(c, body)) },
      { t: 'Le toit : une forme arrondie posée sur la carrosserie, avec deux vitres dedans.',
        d: c => D(c, sh.p('M27 51 L36 37 Q38 35 42 35 L64 35 Q67 35 69 38 L77 51'), sh.p('M33 49 L39 39 L49 39 L49 49 Z'), sh.p('M53 39 L64 39 L70 49 L53 49 Z')) },
      { t: 'Les détails : un phare à l\'avant, un feu à l\'arrière, la ligne de la portière et sa poignée.',
        d: c => { D(c, sh.e(88, 57, 2, 3), sh.rr(10.5, 55, 3, 5, 1), sh.rr(54, 55, 5, 1.6, .8)); out(c, [wL, wR], () => D(c, sh.l(51, 51, 51, 70))); } },
      { t: 'La route avec ses pointillés, un soleil, un nuage, un cadre. En route !',
        d: c => { out(c, [wL, wR], () => D(c, sh.l(1, 79, 99, 79))); for (const x of [6, 30, 54, 78]) D(c, sh.rr(x, 88, 14, 2.5, 1.2)); D(c, frame, sun(15, 15, 6), cloudSmall(60, 22, 22)); } },
    ]);
  }
  {
    const hull = sh.poly([16, 66, 84, 66, 72, 80, 28, 80]);
    const waves = y => { let d = `M1 ${y}`; for (let x = 1; x < 97; x += 12) d += ` Q${x + 6} ${y - 4} ${x + 12} ${y}`; return sh.p(d + ` L99 ${y}`); };
    add('boat', 'Bateau', 'Objets & lieux', [
      { t: 'La coque : un trapèze, plus large en haut qu\'en bas.', g: c => D(c, hline(66, 8, 92)), d: c => D(c, hull) },
      { t: 'Le mât : un trait vertical bien droit, au milieu de la coque. Fais-le en un seul geste, de haut en bas.',
        g: c => D(c, vline(50, 6, 66)), d: c => D(c, sh.rr(49, 12, 2, 54)) },
      { t: 'Deux voiles en triangle, une de chaque côté du mât. Le bord extérieur est un peu courbé, comme gonflé par le vent.',
        d: c => D(c, sh.p('M48 18 L48 62 L20 62 Q34 44 48 18 Z'), sh.p('M52 24 L52 62 L76 62 Q66 46 52 24 Z')) },
      { t: 'Un drapeau en haut du mât, une bande et des hublots ronds sur la coque.',
        d: c => { D(c, sh.poly([51, 12, 61, 15, 51, 18], false), sh.c(32, 74, 2.5), sh.c(50, 74, 2.5), sh.c(68, 74, 2.5)); inn(c, hull, () => D(c, sh.l(5, 69.5, 95, 69.5))); } },
      { t: 'La mer : des vagues qui passent devant la coque. Puis des mouettes (des « m » arrondis), le soleil et un cadre.',
        d: c => { out(c, [hull], () => D(c, waves(79))); D(c, waves(89), frame, sun(84, 18, 7), sh.p('M14 26 Q18 21 22 26 Q26 21 30 26'), sh.p('M28 16 Q30.5 13 33 16 Q35.5 13 38 16')); } },
    ]);
  }
  {
    const body = sh.p('M50 10 C62 22 62 50 58 76 L42 76 C38 50 38 22 50 10 Z');
    add('rocket', 'Fusée', 'Objets & lieux', [
      { t: 'Le corps : une forme d\'obus, pointue en haut et droite en bas. Aide-toi d\'une ligne verticale au milieu.',
        g: c => D(c, vline(50, 5, 95)), d: c => D(c, body) },
      { t: 'Le hublot : deux cercles l\'un dans l\'autre. Ajoute une bande courbe sous la pointe.',
        d: c => { D(c, sh.c(50, 40, 6), sh.c(50, 40, 4)); inn(c, body, () => D(c, sh.p('M30 25 Q50 20 70 25'))); } },
      { t: 'Les ailerons de chaque côté en bas, et une petite porte.',
        d: c => { mir(c, () => out(c, [body], () => D(c, sh.poly([44, 58, 32, 74, 32, 82, 44, 76], false)))); D(c, sh.rr(46, 54, 8, 14, 1)); } },
      { t: 'Les flammes sous la fusée : une grande flamme, et une plus petite dedans.',
        d: c => out(c, [body], () => D(c, sh.p('M44 74 C42 84 47 88 50 96 C53 88 58 84 56 74'), sh.p('M47 74 Q47 83 50 88 Q53 83 53 74'))) },
      { t: 'L\'espace : des étoiles, une planète avec son anneau, et un cadre.',
        d: c => { const pl = sh.c(22, 32, 8); D(c, frame, pl, sh.c(20, 29, 1.8), sh.c(25, 35, 1.2)); out(c, [pl], () => D(c, sh.e(22, 32, 13, 3.5, -0.3)));
          D(c, [[15, 12, 3], [80, 12, 4], [88, 42, 2.5], [12, 62, 3.5], [24, 86, 2.5], [86, 76, 3]].map(([x, y, r]) => sh.star(x, y, r))); } },
    ]);
  }
  {
    const s1 = sh.p('M28 58 C26 38 40 32 50 32 C60 32 74 38 72 58 Q66 63 61 58 Q55 64 50 58 Q45 64 39 58 Q33 63 28 58 Z');
    const s2 = sh.c(50, 27, 13);
    const cone = sh.poly([31, 57, 69, 57, 50, 95]);
    const heart = (x, y, s) => sh.p(`M${x} ${y + s * .3} C${x} ${y - s * .3} ${x + s * .5} ${y - s * .3} ${x + s * .5} ${y + s * .1} C${x + s * .5} ${y - s * .3} ${x + s} ${y - s * .3} ${x + s} ${y + s * .3} C${x + s} ${y + s * .6} ${x + s * .5} ${y + s * .8} ${x + s * .5} ${y + s} C${x + s * .5} ${y + s * .8} ${x} ${y + s * .6} ${x} ${y + s * .3} Z`);
    add('icecream', 'Glace', 'Objets & lieux', [
      { t: 'La boule du bas : un dôme arrondi, avec le dessous en vagues (la glace qui coule un peu).', g: c => D(c, vline(50, 8, 96)), d: c => D(c, s1) },
      { t: 'La deuxième boule, posée derrière la première : un cercle dont le bas est caché.', d: c => out(c, [s1], () => D(c, s2)) },
      { t: 'La cerise sur le dessus, avec sa petite queue.', d: c => out(c, [s2], () => D(c, sh.c(50, 12, 3.5), sh.p('M50 8.5 Q52 4 57 4'))) },
      { t: 'Le cornet : un triangle pointe en bas sous la glace, avec un quadrillage en diagonale.',
        d: c => { out(c, [s1], () => { D(c, cone); inn(c, cone, () => { for (let x = -40; x < 140; x += 7) D(c, sh.l(x, 50, x + 30, 100), sh.l(x, 50, x - 30, 100)); }); }); } },
      { t: 'Des vermicelles sur la glace (des petits traits dans tous les sens), des cœurs et un cadre. Miam !',
        d: c => { D(c, frame, heart(10, 12, 10), heart(80, 70, 9), heart(83, 14, 6)); for (const [x, y, a] of [[40, 44, .5], [50, 40, -.6], [60, 46, .3], [44, 24, -.4], [56, 22, .7], [50, 32, 0], [36, 52, -.2], [64, 52, .9]])
          D(c, sh.l(x - Math.cos(a) * 1.8, y - Math.sin(a) * 1.8, x + Math.cos(a) * 1.8, y + Math.sin(a) * 1.8)); } },
    ]);
  }

  // =================== PERSONNAGES & MOTIFS ===================
  {
    const head = sh.p('M50 12 C72 12 78 35 76 52 C74 74 62 88 50 88 C38 88 26 74 24 52 C22 35 28 12 50 12 Z');
    const hair = sh.p('M22 54 C14 24 34 4 52 6 C72 8 86 26 78 54 C76 40 72 32 64 27 C56 34 40 34 30 30 C26 38 24 46 22 54 Z');
    const eyeL = sh.p('M31 50 Q38 44.5 45 50 Q38 54 31 50 Z');
    add('face', 'Visage', 'Personnages & motifs', [
      { t: 'La tête : un ovale en forme d\'œuf, un peu plus étroit en bas (le menton).', d: c => D(c, head) },
      { t: 'Les lignes de construction : un trait vertical au milieu, un horizontal à MI-HAUTEUR de la tête. Les yeux vont sur cette ligne — beaucoup de débutants les mettent trop haut ! Ajoute deux lignes plus bas : le nez et la bouche.',
        g: c => D(c, vline(50, 8, 92), hline(50, 18, 82), hline(66, 36, 64), hline(75, 36, 64)) },
      { t: 'Les yeux en amande, posés sur la ligne du milieu. Entre les deux yeux, il y a la place d\'un troisième œil. Ajoute l\'iris, la pupille et les sourcils.',
        d: c => mir(c, () => { D(c, eyeL); inn(c, eyeL, () => D(c, sh.c(38, 49.5, 3), sh.c(38, 49.5, 1.2))); D(c, sh.p('M30 44 Q37 40 45 43')); }) },
      { t: 'Le nez se termine sur la deuxième ligne : dessine juste le bas (les narines), c\'est plus joli. La bouche est sur la troisième ligne, aussi large que l\'espace entre les pupilles.',
        d: c => D(c, sh.p('M47 63 Q45 66 47.5 67 Q50 68.5 52.5 67 Q55 66 53 63'), sh.p('M41 75 Q46 72.5 50 74 Q54 72.5 59 75 Q50 81 41 75 Z'), sh.p('M41 75 Q50 76.5 59 75')) },
      { t: 'Les oreilles : entre la ligne des yeux et celle du nez, collées sur les côtés. Puis le cou et les épaules.',
        d: c => { mir(c, () => out(c, [head], () => D(c, sh.p('M30 50 Q17 48 17.5 57 Q18.5 67 31 66'), sh.p('M40 80 L40 91'), sh.p('M40 91 Q22 91 14 99')))); D(c, sh.p('M21 54 Q19.5 58 23 61'), sh.p('M79 54 Q80.5 58 77 61'), sh.p('M40 91 Q50 98 60 91')); } },
      { t: 'Les cheveux : une grande forme qui couvre le haut de la tête et dépasse un peu. Dessine quelques mèches, pas chaque cheveu ! Termine avec un cadre.',
        d: c => { D(c, hair, frame); inn(c, hair, () => D(c, sh.p('M40 6 Q36 18 30 30'), sh.p('M56 6 Q62 18 64 27'), sh.p('M48 4 Q46 20 44 33'))); } },
    ]);
  }
  {
    add('mandala', 'Mandala', 'Personnages & motifs', [
      { t: 'Des cercles qui ont tous le même centre : c\'est la base de tout mandala. Trace aussi une croix et deux diagonales pour répartir les motifs.',
        g: c => D(c, vline(50, 2, 98), hline(50, 2, 98), sh.l(15, 15, 85, 85), sh.l(85, 15, 15, 85)), d: c => D(c, sh.c(50, 50, 5), sh.c(50, 50, 17), sh.c(50, 50, 32), sh.c(50, 50, 47)) },
      { t: 'Premier anneau : 8 petits pétales autour du centre, un sur chaque ligne de construction.',
        d: c => { for (let i = 0; i < 8; i++) { const a = i * PI / 4; D(c, sh.e(50 + Math.cos(a) * 11, 50 + Math.sin(a) * 11, 5.5, 2.6, a)); } } },
      { t: 'Deuxième anneau : 16 pointes, comme une étoile, avec un petit rond dans chacune.',
        d: c => { for (let i = 0; i < 16; i++) { const a = i * PI / 8, d = PI / 16;
          D(c, sh.p(`M${50 + Math.cos(a - d) * 17} ${50 + Math.sin(a - d) * 17} Q${50 + Math.cos(a - d * .2) * 26} ${50 + Math.sin(a - d * .2) * 26} ${50 + Math.cos(a) * 31} ${50 + Math.sin(a) * 31} Q${50 + Math.cos(a + d * .2) * 26} ${50 + Math.sin(a + d * .2) * 26} ${50 + Math.cos(a + d) * 17} ${50 + Math.sin(a + d) * 17}`),
            sh.c(50 + Math.cos(a) * 23, 50 + Math.sin(a) * 23, 1.6)); } } },
      { t: 'Dernier anneau : 12 grands pétales, et un petit rond entre chaque. Prends ton temps, c\'est très relaxant !',
        d: c => { for (let i = 0; i < 12; i++) { const a = i * PI / 6, b = a + PI / 12; D(c, sh.e(50 + Math.cos(a) * 39.5, 50 + Math.sin(a) * 39.5, 7, 3.8, a), sh.c(50 + Math.cos(b) * 41, 50 + Math.sin(b) * 41, 2.2)); } } },
    ]);
  }

  window.MODELS = MODELS;
})();

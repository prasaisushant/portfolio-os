/* Port Azura — jobs. Each job has a start marker in the city, a start(G, M) that sets things up,
   and returns { update(dt) -> 'pass' | 'fail reason' | null, end() }. M holds the shared helpers. */
(() => {
const Z = OS.AZ;
const C = () => Z.CITY;

// race loops on the road grid: corner nodes, expanded to every intersection in between
const loop = (W, corners) => {
  const out = [];
  for (let k = 0; k < corners.length; k++) {
    const [a, b] = [corners[k], corners[(k + 1) % corners.length]];
    const di = Math.sign(b[0] - a[0]), dj = Math.sign(b[1] - a[1]);
    for (let i = a[0], j = a[1]; i !== b[0] || j !== b[1]; i += di, j += dj) { const n = W.node(i + di, j + dj); out.push({ x: n.x, z: n.z }); }
  }
  return out;
};

const race = (opts) => (G, M) => {
  const W = G.W, P = G.player;
  const pts0 = loop(W, opts.corners), n0 = W.node(...opts.corners[0]), n1 = W.node(...opts.corners[1]);
  const ux = Math.sign(n1.x - n0.x), uz = Math.sign(n1.z - n0.z), rx = -uz, rz = ux;
  const sx = n0.x + ux * 30, sz = n0.z + uz * 30, h = Math.atan2(ux, uz);
  const pts = []; for (let l = 0; l < opts.laps; l++) pts.push(...pts0); pts.push({ x: sx + ux * 4, z: sz + uz * 4, finish: true });
  // drop the first points that are behind the grid
  const car = M.car('sports', sx - ux * 2 + rx * 3.4, sz - uz * 2 + rz * 3.4, h, { color: '#ff7a59' });
  M.putIn(car);
  const rivals = [];
  const cols = ['#3ff0e9', '#ffd23f', '#b99bff', '#5cff9d', '#ff4f8b'];
  for (let k = 0; k < opts.rivals; k++) {
    const row = Math.floor((k + 1) / 2), side = (k + 1) % 2 ? -1 : 1;
    const v = M.car(k % 2 ? 'muscle' : 'sports', sx - ux * (2 + row * 9) + rx * 3.4 * side, sz - uz * (2 + row * 9) + rz * 3.4 * side, h, { color: cols[k] });
    v.ai = { mode: 'none' }; v.driver = { npc: true }; v.god = false; v.raceTop = opts.top + (k % 3) * 2; rivals.push(v);
  }
  let cd = 3.5, pi = 0, t = 0, ring = null, ring2 = null, finished = false;
  const showCp = () => {
    ring && ring.remove(); ring2 && ring2.remove();
    const p = pts[pi], q = pts[pi + 1];
    const a = q ? Math.atan2(q.x - p.x, q.z - p.z) : h;
    ring = G.ring(p.x, p.z, a, p.finish ? '#ffffff' : '#3ff0e9');
    if (q) ring2 = G.ring(q.x, q.z, a, '#3ff0e9', undefined, .3);
    M.target(p.x, p.z, true);
  };
  showCp();
  const prog = (v, i) => { const p = pts[Math.min(i, pts.length - 1)]; return i - Math.min(1, Math.hypot(p.x - v.x, p.z - v.z) / 80); };
  M.objective(`<b>${opts.name}</b><br>Win the race. ${opts.laps} lap${opts.laps > 1 ? 's' : ''}, ${opts.rivals} rivals.`);
  G.noCrime = true;
  return {
    update(dt) {
      if (cd > 0) {
        const prev = Math.ceil(cd); cd -= dt; const now = Math.ceil(cd);
        car.vx = car.vz = 0; for (const v of rivals) { v.vx = v.vz = 0; }
        if (now !== prev) { if (now > 0) { G.hud.banner(String(now), '', '#ffe08a', 900); G.A.beep(false); } else { G.hud.banner('GO!', '', '#5cff9d', 900); G.A.beep(true); for (const v of rivals) v.ai = { mode: 'race', pts, i: 0, total: pts.length, top: v.raceTop }; } }
        return;
      }
      t += dt;
      if (P.car !== car) { M.leftT = (M.leftT || 0) + dt; if (M.leftT > 12) return 'You left your car.'; } else M.leftT = 0;
      if (car.wrecked) return 'Your car is wrecked.';
      const p = pts[pi];
      if (P.car === car && Math.hypot(p.x - car.x, p.z - car.z) < 13) { pi++; G.A.beep(true); if (pi >= pts.length) finished = true; else showCp(); }
      const me = prog(car, pi);
      let pos = 1; for (const v of rivals) { if (v.wrecked) continue; const rp = v.ai.i >= pts.length ? 1e9 : prog(v, v.ai.i || 0); if (rp > me) pos++; v.ai.band = Z.clamp(1 + (me - rp) * .04, .86, 1.12); }
      const lap = Math.min(opts.laps, Math.floor(pi / pts0.length) + 1);
      M.objective(`<b>${opts.name}</b><br>Position <b style="font-size:1.4em;color:#ffe08a">${pos}</b> / ${opts.rivals + 1} · Lap ${lap}/${opts.laps} · CP ${pi}/${pts.length}`);
      G.hud.timer(t);
      if (finished) {
        const best = G.stats.best[opts.id]; if (pos === 1 && (!best || t < best)) G.stats.best[opts.id] = t;
        return pos === 1 ? 'pass' : `You finished ${pos}${['', 'st', 'nd', 'rd'][pos] || 'th'}.`;
      }
      if (rivals.some(v => v.ai.i >= pts.length) && pos > 1 && t > 5 && rivals.every(v => v.wrecked || v.ai.i >= pts.length)) return 'Everyone beat you to the line.';
      return null;
    },
    end() { ring && ring.remove(); ring2 && ring2.remove(); G.noCrime = false; }
  };
};

Z.MISSIONS = [
  { id: 'race1', name: 'Midnight Run', icon: '🏁', reward: 6000, desc: 'Street race through downtown against three night crews. Two laps, no rules.',
    at: W => ({ x: (W.rc(4) + W.rc(5)) / 2, z: W.rc(1) + 10 }),
    intro: ['Vex', 'Heard you think you can drive. Downtown loop, two laps. Loser buys the noodles.'],
    start: race({ id: 'race1', name: 'Midnight Run', corners: [[4, 1], [8, 1], [8, 5], [6, 5], [6, 7], [2, 7], [2, 4], [0, 4], [0, 1]], laps: 2, rivals: 3, top: 50 }) },
  { id: 'race2', name: 'Harbor Sprint', icon: '🏎️', reward: 8000, desc: 'One fast lap of the whole island with five rivals. Watch the ramps.',
    at: W => ({ x: W.rc(1) + 10, z: (W.rc(8) + W.rc(7)) / 2 }),
    intro: ['Vex', 'Full island, one lap. Five of my best. Try to keep up this time.'],
    start: race({ id: 'race2', name: 'Harbor Sprint', corners: [[0, 8], [0, 0], [8, 0], [8, 8]], laps: 1, rivals: 5, top: 56 }) },

  { id: 'delivery', name: 'Hot Delivery', icon: '📦', reward: 2500, desc: 'Get a van of very fragile cargo across town fast. Dents cost you the job.',
    at: W => ({ x: W.poi.diner.x - 8, z: W.poi.diner.z - 1 }),
    intro: ['Mama Dee', 'Chandeliers. Antique. Don\'t ask. Airfield hangar, 90 seconds, no scratches.'],
    start(G, M) {
      const W = G.W, P = G.player, a = W.poi.diner;
      const van = M.car('van', a.x - 14, a.z - 5, Math.PI / 2, { color: '#e8e2d6' }); M.putIn(van);
      const dest = { x: Z.CITY.AIR.x1 - 18, z: -90 + 26 };
      M.target(dest.x, dest.z); let t = 95;
      return {
        update(dt) {
          t -= dt; G.hud.timer(t);
          const cargo = Math.round(van.hp / van.maxHp * 100);
          M.objective(`<b>Hot Delivery</b><br>Drive to the airfield hangar. Cargo condition <b style="color:${cargo > 60 ? '#9dffb0' : '#ff6b6b'}">${cargo}%</b>`);
          if (van.wrecked || cargo < 45) return 'The cargo is smashed.';
          if (t <= 0) return 'Too slow.';
          if (P.car === van && Math.hypot(van.x - dest.x, van.z - dest.z) < 8 && van.speed < 4) return 'pass';
          return null;
        }
      };
    } },

  { id: 'taxi', name: 'Fare Game', icon: '🚕', reward: 3000, desc: 'Drive a cab for the night. Four fares, each one in a hurry.',
    at: W => ({ x: W.fountain.x - 22, z: W.fountain.z + 36 }),
    start(G, M) {
      const W = G.W, P = G.player, at = Z.MISSIONS.find(m => m.id === 'taxi').at(W);
      const cab = M.car('taxi', at.x + 2, at.z - 7, Math.PI / 2); M.putIn(cab);
      let fare = 0, phase = 'pick', pax = null, t = 0, dest = null, tips = 0;
      const pick = () => { const s = G.randomSidewalk(cab.x, cab.z, 90, 260); pax = G.spawnPed(s.x, s.z, s.bi, s.bj, s.bc); pax.state = 'wait'; pax.target = true; pax.walkSpd = 0; M.own(pax); M.target(s.x, s.z); phase = 'pick'; t = 45; };
      const drop = () => { const s = G.randomSidewalk(cab.x, cab.z, 200, 420); dest = s; M.target(s.x, s.z); phase = 'drop'; t = 25 + Math.hypot(s.x - cab.x, s.z - cab.z) / 9; };
      pick();
      return {
        update(dt) {
          if (cab.wrecked) return 'You wrecked the cab.';
          if (P.car !== cab) { M.leftT = (M.leftT || 0) + dt; if (M.leftT > 15) return 'You abandoned the cab.'; } else M.leftT = 0;
          t -= dt; G.hud.timer(t);
          if (t <= 0) return phase === 'pick' ? 'The fare got another ride.' : 'Your passenger bailed.';
          if (pax && pax.dead) return 'That was your customer...';
          M.objective(`<b>Fare Game</b> · fare ${fare + 1}/4<br>${phase === 'pick' ? 'Pick up the passenger.' : 'Drive them to the marker.'} Tips so far ${Z.money(tips)}`);
          if (pax && pax.state === 'wait') pax.h += Math.sin(G.time * 2) * .01;
          if (phase === 'pick' && Math.hypot(pax.x - cab.x, pax.z - cab.z) < 7 && cab.speed < 3) { pax.hidden = true; pax.m.visible = false; drop(); G.A.click(); G.hud.msg('Passenger', ['Step on it!', 'Harbor, and hurry.', 'You know a shortcut, right?', 'I\'m late for my own wedding!'][fare], '🧍'); }
          if (phase === 'drop' && Math.hypot(dest.x - cab.x, dest.z - cab.z) < 8 && cab.speed < 3) {
            const tip = Math.round(t * 8); tips += tip; G.cash += 150 + tip; G.A.cash(); fare++;
            pax.hidden = false; pax.m.visible = true; pax.x = dest.x; pax.z = dest.z; pax.state = 'walk'; pax.walkSpd = 1.4; pax.target = false; Object.assign(pax, G.nearestCorner(dest.x, dest.z)); pax = null;
            if (fare >= 4) return 'pass';
            pick();
          }
          return null;
        }
      };
    } },

  { id: 'turf', name: 'Turf War', icon: '🔥', reward: 5000, desc: 'The Red Tide crew took over a corner on the south side. Take it back.',
    at: W => ({ x: W.rc(5) + 9, z: W.rc(7) - 3 }),
    intro: ['Mama Dee', 'Red Tide is selling on my corner. Go remind them whose island this is. Take a shotgun.'],
    start(G, M) {
      const W = G.W, cx = (W.bx0(6) + W.bx1(6)) / 2, cz = W.rc(8) - 0;
      if (!G.inv.shotgun) G.giveWeapon('shotgun', 24);
      const gang = [];
      for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, d = 6 + Math.random() * 10; const g = G.spawnArmed('gang', cx + Math.cos(a) * d, cz + Math.sin(a) * d * .5, { weapon: k % 3 === 0 ? 'smg' : 'pistol', hostile: true, alert: false, range: 18 }); M.own(g); gang.push(g); }
      for (let k = 0; k < 2; k++) { const v = M.car('muscle', cx - 10 + k * 18, cz - 3.4, Math.PI / 2, { color: '#7a0f16' }); v.locked = false; }
      M.target(cx, cz); G.noCrime = true;
      return {
        update() {
          const left = gang.filter(g => !g.dead).length;
          M.objective(`<b>Turf War</b><br>Take out the Red Tide crew: <b>${left}</b> left.`);
          if (left === 0) return 'pass';
          return null;
        },
        end() { G.noCrime = false; }
      };
    } },

  { id: 'bigair', name: 'Big Air', icon: '🛹', reward: 4000, desc: 'Fly a muscle car through four rings over the city\'s ramps in two minutes.',
    at: W => ({ x: Z.CITY.AIR.x0 + 60, z: -170 }),
    start(G, M) {
      const W = G.W, P = G.player;
      const car = M.car('muscle', Z.CITY.AIR.x0 + 74, -150, Math.PI, { color: '#ffd23f' }); M.putIn(car);
      const picks = [W.ramps[8], W.ramps[1], W.ramps[3], W.ramps[9]];
      const rings = picks.map(rp => { const x = rp.x + rp.dx * (rp.L / 2 + (rp.mega ? 18 : 9)), z = rp.z + rp.dz * (rp.L / 2 + (rp.mega ? 18 : 9)); const r = G.ring(x, z, Math.atan2(rp.dx, rp.dz), '#ffd23f', (rp.mega ? 4 : 1)); return { x, z, r, y: rp.mega ? 10 : 7, done: false, rp }; });
      const blips = rings.map(r => G.blip(r.x, r.z, '#ffd23f', '★'));
      let t = 130, next = 0; M.target(picks[0].x - picks[0].dx * 40, picks[0].z - picks[0].dz * 40);
      return {
        update(dt) {
          t -= dt; G.hud.timer(t);
          if (car.wrecked) return 'You wrecked the car.';
          const left = rings.filter(r => !r.done).length;
          M.objective(`<b>Big Air</b><br>Jump through the gold rings: ${4 - left}/4. Hit the ramps fast.`);
          for (const [k, r] of rings.entries()) {
            if (r.done) continue;
            if (P.car === car && car.air && Math.hypot(car.x - r.x, car.z - r.z) < 9) { r.done = true; r.r.remove(); blips[k].remove(); G.A.pass(); G.hud.banner('NICE AIR!', '', '#ffd23f', 1200); G.cash += 250; }
          }
          const nx = rings.find(r => !r.done); if (nx) M.target(nx.rp.x - nx.rp.dx * 40, nx.rp.z - nx.rp.dz * 40, false, true);
          if (!nx) return 'pass';
          if (t <= 0) return 'Out of time.';
          return null;
        },
        end() { rings.forEach(r => r.done || r.r.remove()); blips.forEach(b => b.remove()); }
      };
    } },

  { id: 'chase', name: 'Gold Rush', icon: '🚨', reward: 5500, desc: 'A thief stole a gold supercar from the police lot. Wreck it before it gets off the island.',
    at: W => ({ x: W.poi.police.x + 8, z: W.poi.police.z - 2 }),
    intro: ['Det. Okafor', 'Off the record: somebody just took our seized supercar. Stop it. Any way you like.'],
    start(G, M) {
      const W = G.W, P = G.player;
      const ride = M.car('police', W.poi.police.x - 6, W.poi.police.z - 6, Math.PI / 2); ride.copCar = false; M.putIn(ride);
      const n = W.nearestNode(W.poi.police.x + 60, W.poi.police.z - 60);
      const tgt = M.car('sports', n.x, n.z, 0, { color: '#d4af37' }); tgt.maxHp = tgt.hp = 260; tgt.ai = { mode: 'flee', spd: 31 }; tgt.driver = { npc: true };
      const b = G.blip(tgt.x, tgt.z, '#d4af37', '$');
      G.noCrime = true; let t = 170;
      return {
        update(dt) {
          t -= dt; G.hud.timer(t); b.set(tgt.x, tgt.z); M.target(tgt.x, tgt.z, false, true);
          const hp = Math.max(0, Math.round(tgt.hp / tgt.maxHp * 100));
          M.objective(`<b>Gold Rush</b><br>Ram or shoot the gold car. Its health <b style="color:#ffd75e">${hp}%</b>`);
          if (tgt.wrecked || tgt.hp <= 0) return 'pass';
          if (t <= 0) return 'The thief got away.';
          return null;
        },
        end() { b.remove(); G.noCrime = false; }
      };
    } },

  { id: 'fireworks', name: 'Fireworks Night', icon: '🎆', reward: 4500, desc: 'Here\'s a rocket launcher. Blow up eight cars in a minute. For science.',
    at: W => ({ x: W.poi.hideout.x + 6, z: W.poi.hideout.z - 10 }),
    intro: ['Rocco', 'Insurance job. The more cars go boom, the more everybody gets paid. Don\'t ask me how.'],
    start(G, M) {
      G.giveWeapon('launcher', 16); let n = 0, t = 70;
      G.onWreck = v => { if (v.burnSrc === G.player) { n++; G.cash += 100; } };
      return {
        update(dt) {
          t -= dt; G.hud.timer(t);
          if (G.inv.launcher && G.inv.launcher.mag + G.inv.launcher.ammo < 2) G.inv.launcher.ammo += 4;
          M.objective(`<b>Fireworks Night</b><br>Cars destroyed: <b>${n}</b> / 8`);
          if (n >= 8) return 'pass'; if (t <= 0) return 'Not enough fireworks.';
          return null;
        },
        end() { G.onWreck = null; }
      };
    } },

  { id: 'tank', name: 'Iron Parade', icon: '🪖', reward: 7000, desc: 'Borrow the army\'s tank and flatten twelve cars before the military shows up.',
    at: W => ({ x: W.poi.tank.x - 12, z: W.poi.tank.z - 10 }),
    start(G, M) {
      const W = G.W, P = G.player;
      let tank = G.vehicles.find(v => v.kind === 'tank' && !v.wrecked);
      if (!tank) tank = G.spawnTank(W.poi.tank.x, W.poi.tank.z, W.poi.tank.h);
      tank.special = null; tank.mission = true; M.putIn(tank);
      let n = 0, t = 120; G.onWreck = v => { if (v.burnSrc === G.player || v.burnSrc === tank.driver) n++; };
      G.setWanted(3, true);
      return {
        update(dt) {
          t -= dt; G.hud.timer(t);
          M.objective(`<b>Iron Parade</b><br>Vehicles destroyed: <b>${n}</b> / 12. The cops are not happy.`);
          if (tank.wrecked) return 'They took out the tank.';
          if (n >= 12) return 'pass'; if (t <= 0) return 'Parade\'s over.';
          return null;
        },
        end() { G.onWreck = null; G.wanted.lock = false; }
      };
    } },

  { id: 'skytour', name: 'Sky Tour', icon: '✈️', reward: 6500, desc: 'Take the plane up and thread eight rings through the skyline.',
    at: W => ({ x: W.poi.runway.x + 18, z: W.poi.runway.z }),
    start(G, M) {
      const W = G.W, P = G.player;
      let plane = G.vehicles.find(v => v.kind === 'plane' && !v.wrecked && !v.driver);
      if (!plane) plane = G.spawnPlane(W.poi.runway.x, W.poi.runway.z, W.poi.runway.h);
      plane.special = null; plane.mission = true; M.putIn(plane);
      const path = [[Z.CITY.AIR.x0 + 40, -320, 50], [200, -250, 70], [0, -120, 110], [-150, -40, 80], [-60, 120, 60], [80, 30, 150], [240, 180, 60], [Z.CITY.AIR.x0 + 40, 160, 30]];
      const rings = path.map(([x, z, y], k) => { const q = path[k + 1] || path[k - 1], a = Math.atan2((q[0] - x) * (k + 1 < path.length ? 1 : -1), (q[1] - z) * (k + 1 < path.length ? 1 : -1)); const r = G.ring(x, z, a, '#3ff0e9', y - 6); r.m.scale.setScalar(1.6); return { x, y, z, r }; });
      let i = 0, t = 200;
      return {
        update(dt) {
          t -= dt; G.hud.timer(t);
          if (plane.wrecked) return 'You crashed the plane.';
          const r = rings[i]; M.target(r.x, r.z, false, true);
          rings.forEach((q, k) => q.r.m.material.opacity = k === i ? .95 : k > i ? .25 : 0);
          M.objective(`<b>Sky Tour</b><br>Fly through ring ${i + 1} of ${rings.length}. Altitude ${Math.round(plane.y)} m, ring at ${r.y} m.`);
          if (P.car === plane && Math.hypot(plane.x - r.x, plane.z - r.z, plane.y - r.y) < 13) { i++; G.A.beep(true); G.cash += 200; if (i >= rings.length) return 'pass'; }
          if (t <= 0) return 'Out of fuel and time.';
          return null;
        },
        end() { rings.forEach(r => r.r.remove()); }
      };
    } },

  { id: 'rooftop', name: 'Rooftop Run', icon: '🚁', reward: 5000, desc: 'Fly the helicopter and land on three rooftops to drop off packages.',
    at: W => ({ x: W.poi.helipad.x - 10, z: W.poi.helipad.z + 10 }),
    start(G, M) {
      const W = G.W, P = G.player;
      let heli = G.vehicles.find(v => v.kind === 'heli' && !v.wrecked && !v.driver && !v.copHeli);
      if (!heli) heli = G.spawnHeli(W.poi.helipad.x, W.poi.helipad.z, Math.PI);
      heli.special = null; heli.mission = true; M.putIn(heli);
      // three tall roofs downtown
      const roofs = W.boxes.filter(b => b.h > 40 && b.h < 140 && (b.x1 - b.x0) > 12 && b.tag !== 'tree').sort(() => Math.random() - .5).slice(0, 3).map(b => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, y: b.h }));
      let i = 0, beam = G.beam(roofs[0].x, roofs[0].z, '#ffd75e', { y: roofs[0].y + .1, r: 5, h: 30 }), t = 180, land = 0;
      return {
        update(dt) {
          t -= dt; G.hud.timer(t);
          if (heli.wrecked) return 'The helicopter went down.';
          const r = roofs[i]; M.target(r.x, r.z, false, true);
          M.objective(`<b>Rooftop Run</b><br>Land on the marked roof (${i + 1}/3) and hold still.`);
          const on = P.car === heli && Math.hypot(heli.x - r.x, heli.z - r.z) < 6 && Math.abs(heli.y - r.y) < 1.5 && heli.speed < 3;
          land = on ? land + dt : 0;
          if (on) G.hud.timer(`drop ${Math.max(0, 2 - land).toFixed(1)}`);
          if (land > 2) { i++; land = 0; G.A.pass(); G.cash += 300; if (i >= 3) return 'pass'; beam.set(roofs[i].x, roofs[i].z, roofs[i].y + .1); }
          if (t <= 0) return 'Too slow.';
          return null;
        },
        end() { beam.remove(); }
      };
    } },

  { id: 'jewel', name: 'Lumière Heist', icon: '💎', reward: 25000, desc: 'Smash the six display cases at Lumière Jewels, then lose the cops.',
    at: W => ({ x: W.poi.jewel.x + 7, z: W.poi.jewel.z - 1 }),
    intro: ['Mama Dee', 'Six cases, forty-five seconds before the shutters lock. Then make the cops forget your face.'],
    start(G, M) {
      const W = G.W, P = G.player, J = W.poi.jewel;
      let smashed = 0, t = 45, phase = 'smash';
      const cases = J.cases.map(c => ({ ...c, done: false, it: null }));
      M.target(J.x, J.z + 6);
      const smash = c => { if (c.done) return; c.done = true; smashed++; G.fx.glass(c.x, 1.3, c.z); G.A.crash(.5, 0); P.punch = .3; G.cash += 1500; G.A.cash(); c.it.hidden = true; if (smashed === 1) { G.setWanted(2); G.hud.msg('Scanner', 'Silent alarm at Lumière Jewels, units respond.', '📻'); } };
      for (const c of cases) { c.it = { x: c.x, z: c.z, r: 2.4, onFoot: true, text: 'Smash the case', fn: () => smash(c) }; G.interactables.push(c.it); M.own({ remove: () => { const i = G.interactables.indexOf(c.it); if (i >= 0) G.interactables.splice(i, 1); } }); }
      const blips = cases.map(c => G.blip(c.x, c.z, '#ff9ff3', '◆'));
      // shooting a case also works
      G.onShotHit = hit => { if (hit.kind !== 'world') return; for (const c of cases) if (!c.done && Math.hypot(hit.x - c.x, hit.z - c.z) < 2 && hit.y < 2) smash(c); };
      return {
        update(dt) {
          cases.forEach((c, k) => { if (c.done) blips[k].remove(); });
          if (phase === 'smash') {
            if (smashed > 0) { t -= dt; G.hud.timer(t); }
            M.objective(`<b>Lumière Heist</b><br>Smash the display cases (E or shoot them): <b>${smashed}</b> / 6`);
            if (smashed >= 6) { phase = 'escape'; G.setWanted(3); G.hud.banner('GO GO GO', 'Lose the cops', '#ff9ff3', 2000); M.target(null); G.hud.timer(null); }
            else if (t <= 0) return 'The shutters came down.';
          } else {
            M.objective(`<b>Lumière Heist</b><br>Lose the cops. Get out of their sight until the stars go away.`);
            if (G.wanted.level === 0) return 'pass';
          }
          return null;
        },
        end() { blips.forEach(b => b.remove()); G.onShotHit = null; }
      };
    } },

  { id: 'bank', name: 'The Azura Bank Job', icon: '🏦', reward: 60000, desc: 'Drill the vault at Azura Bank, hold off the guards and the police, then get the money to the garage.',
    at: W => ({ x: W.poi.bank.x - 6, z: W.poi.bank.z - 1 }),
    intro: ['Mama Dee', 'This is the big one, sugar. Drill takes about half a minute. Guards inside, cops outside. Car will be waiting. Garage on the west side.'],
    start(G, M) {
      const W = G.W, P = G.player, B = W.poi.bank, V = B.vault;
      if (!G.inv.smg) G.giveWeapon('smg', 128); G.armor = 100;
      let phase = 'enter', drill = 0, car = null, alarmT = 0;
      M.target(V.x, V.z - 2);
      const guards = [];
      for (const [x, z] of [[V.x - 12, V.z - 6], [V.x + 12, V.z - 6], [V.x - 6, V.z - 15], [V.x + 6, V.z - 15], [B.x, B.z - 6]]) { const g = G.spawnArmed('guard', x, z, { weapon: 'pistol', hostile: true, alert: false, range: 20, hp: 70 }); M.own(g); guards.push(g); }
      let it = { x: V.x, z: V.z - 2, r: 3, onFoot: true, text: 'Set up the drill', fn: () => { if (phase !== 'enter') return; phase = 'drill'; it.hidden = true; G.setWanted(3, true); guards.forEach(g => g.alert = true); G.hud.msg('Scanner', 'Robbery in progress at Azura Bank. All units!', '📻'); } };
      G.interactables.push(it); M.own({ remove: () => { const i = G.interactables.indexOf(it); if (i >= 0) G.interactables.splice(i, 1); } });
      const drillM = new G.THREE.Mesh(new G.THREE.BoxGeometry(.6, .6, 1.2), G.mat('#ffb300'));
      let spawnT = 0;
      return {
        update(dt) {
          if (phase === 'enter') { M.objective('<b>The Azura Bank Job</b><br>Get inside and set up the drill at the vault.'); return null; }
          if (phase === 'drill') {
            if (!drillM.parent) { drillM.position.set(V.x, 1.4, V.z + 2.8); G.scene.add(drillM); }
            const near = !P.car && Math.hypot(P.x - V.x, P.z - V.z) < 14;
            if (near) drill += dt / 32; drillM.rotation.z += dt * 20;
            if (Math.random() < dt * 20) G.fx.spark(V.x + (Math.random() - .5) * .4, 2.6, V.z + 3.4, 2);
            alarmT += dt; G.A.alarm(alarmT);
            // police storm in
            spawnT -= dt; if (spawnT <= 0) { spawnT = 6; for (let k = 0; k < 2; k++) { const c = G.spawnArmed('cop', B.x + (Math.random() - .5) * 20, B.z - 14, { weapon: Math.random() < .5 ? 'smg' : 'shotgun', range: 18 }); M.own(c); } }
            G.hud.timer(`drill ${Math.floor(Z.clamp(drill, 0, 1) * 100)}%`);
            M.objective(`<b>The Azura Bank Job</b><br>${near ? 'Defend the drill!' : '<span style="color:#ff6b6b">Stay near the vault or the drill stops!</span>'}`);
            if (drill >= 1) {
              phase = 'grab'; G.scene.remove(drillM); B.door.rotation.y = 0; B.door.position.x -= 2.2; G.A.pass();
              it = { x: V.x, z: V.z + 1, r: 3, onFoot: true, text: 'Grab the cash', fn: () => { if (phase !== 'grab') return; phase = 'escape'; G.cash += 0; G.A.cash(); G.hud.banner('$$$', 'Now get to the getaway car', '#9dffb0', 1800);
                car = M.car('muscle', B.x + 8, B.z - 9, Math.PI / 2, { color: '#111' }); car.maxHp = car.hp = 220; M.target(car.x, car.z); G.setWanted(4, true); } };
              G.interactables.push(it); M.own({ remove: () => { const i = G.interactables.indexOf(it); if (i >= 0) G.interactables.splice(i, 1); } });
              G.hud.timer(null);
            }
            return null;
          }
          if (phase === 'grab') { M.objective('<b>The Azura Bank Job</b><br>The vault is open. Grab the cash!'); return null; }
          if (phase === 'escape') {
            if (car && car.wrecked && P.car !== car) { /* any car works after the getaway car is gone */ }
            const h = W.poi.hideout;
            if (P.car) M.target(h.x, h.z); else if (car && !car.wrecked) M.target(car.x, car.z);
            M.objective(`<b>The Azura Bank Job</b><br>${P.car ? 'Get the money to the garage on the west side.' : 'Get in a car!'}`);
            if (P.car && Math.hypot(P.car.x - h.x, P.car.z - h.z) < 8) { G.setWanted(0, false); return 'pass'; }
          }
          return null;
        },
        end() { G.scene.remove(drillM); G.wanted.lock = false; B.door.position.x = B.vault.x; }
      };
    } },

  { id: 'arcade', name: 'Game Over', icon: '👾', reward: 7500, desc: 'They say the old cabinet in the back of the arcade swallows players whole. Go and see.',
    at: W => ({ x: W.poi.arcade.x, z: W.poi.arcade.z }),
    intro: ['Unknown number', 'insert coin. :)'],
    start(G, M) {
      const W = G.W, P = G.player;
      let phase = 'go', handle = null, result = null, box = null;
      M.target(W.poi.arcade.x, W.poi.arcade.z);
      const it = { x: W.poi.arcade.x, z: W.poi.arcade.z, r: 3, onFoot: true, text: 'Play the old cabinet', fn: () => { if (phase === 'go') enter(); } };
      G.interactables.push(it); M.own({ remove: () => { const i = G.interactables.indexOf(it); if (i >= 0) G.interactables.splice(i, 1); } });
      const loadShooter = () => window.RetroShooter ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'apps/sigkill.js'; s.onload = () => window.RetroShooter ? res() : rej(); s.onerror = rej; document.head.appendChild(s); });
      const back = (won, score) => {
        if (box) { try { handle && handle.stop(); } catch (e) {} box.remove(); box = null; handle = null; }
        G.inShooter = false; G.endShooter = null; G.renderer.domElement.style.filter = '';
        result = { won, score: score || 0 };
        if (!G.touch) G.I.lock();
      };
      const enter = () => {
        phase = 'in'; it.hidden = true;
        // glitch into the cabinet
        const cv = G.renderer.domElement; cv.style.transition = 'filter .9s'; cv.style.filter = 'saturate(3) hue-rotate(160deg) contrast(1.6) blur(2px)';
        G.A.whoosh(); G.shake(.5);
        loadShooter().then(() => {
          setTimeout(() => {
            G.inShooter = true; G.I.unlock(); G.I.keys = {};
            box = document.createElement('div'); box.style.cssText = 'position:absolute;inset:0;z-index:8;background:#000';
            G.renderer.domElement.parentElement.appendChild(box);
            G.endShooter = () => back(false, 0);
            try {
              handle = window.RetroShooter.start({ container: box, level: 'mission', isActive: () => G.inShooter && OS.isActive('arcade'), onComplete: r => setTimeout(() => back(!!(r && r.won), r && r.score), 0), onExit: () => setTimeout(() => back(false, 0), 0) });
            } catch (e) { console.warn(e); back(false, 0); result = { broken: true }; }
          }, 900);
        }).catch(() => { cv.style.filter = ''; result = { broken: true }; });
      };
      return {
        update() {
          if (phase === 'go') { M.objective('<b>Game Over</b><br>Find the old cabinet at the neon ARCADE downtown.'); return null; }
          if (result) {
            if (result.broken) return 'The cabinet says OUT OF ORDER. Come back later.';
            if (result.won) { if (result.score) G.cash += Math.min(5000, Math.round(result.score)); G.hud.msg('Unknown number', 'you got out. nobody gets out.'); return 'pass'; }
            return 'The machine won this time.';
          }
          return null;
        },
        end() { if (box) back(false, 0); }
      };
    } }
];

Z.initMissions = (G) => {
  const W = G.W, P = G.player;
  let active = null;
  const markers = [];
  G.missionGiver = m => m.at(W);
  // shared helpers for one run of a job
  const helpers = () => {
    const own = [];
    let beam = null;
    const M = {
      own(x) { own.push(x); return x; },
      car(type, x, z, h, o = {}) { const v = G.spawnCar(type, x, z, h, o); v.mission = true; v.keep = true; own.push(v); return v; },
      putIn(v) { if (P.car && P.car !== v) G.exitVehicle(); P.x = v.x; P.z = v.z; G.enterVehicle(v, true); },
      target(x, z, ring, noBeam) {
        if (x == null) { G.target = null; beam && beam.remove(); beam = null; return; }
        G.target = { x, z };
        if (noBeam || ring) { beam && beam.remove(); beam = null; return; }
        if (!beam) beam = G.beam(x, z, '#ffd75e', { r: 2.2, h: 60 }); else beam.set(x, z);
      },
      objective: t => G.hud.objective(t),
      cleanup() {
        beam && beam.remove(); G.target = null; G.hud.objective(null); G.hud.timer(null);
        for (const o of own) {
          if (o.kind && o.def) { if (o.driver === P) { o.mission = false; o.keep = false; } else if (o.driver && o.driver.npc) { o.driver = null; o.ai = null; o.mission = false; o.keep = false; } else { o.mission = false; o.keep = false; } }
          else if (o.m && o.kind) { if (!o.dead) { o.kind = o.kind === 'ped' ? 'ped' : o.kind; if (o.target) o.target = false; G.removeHuman(o); } }
          else if (o.remove) o.remove();
        }
      }
    };
    return M;
  };
  const start = (def) => {
    if (active || G.dead) return;
    const M = helpers();
    G.waypoint = null;
    if (def.intro) G.hud.msg(def.intro[0], def.intro[1]);
    G.hud.banner(def.name.toUpperCase(), def.desc, '#ffb36b', 2600);
    let ctl;
    try { ctl = def.start(G, M); } catch (e) { console.error(e); M.cleanup(); return; }
    active = G.mission = { def, ctl, M, t: 0 };
    markers.forEach(m => { m.beam.g.visible = false; m.it.hidden = true; });
  };
  const finish = (res) => {
    const { def, ctl, M } = active;
    try { ctl.end && ctl.end(); } catch (e) { console.error(e); }
    M.cleanup(); active = G.mission = null;
    G.humans = G.humans.filter(h => !h.removed);
    if (res === 'pass') {
      const first = !G.done[def.id], pay = first ? def.reward : Math.round(def.reward * .4);
      G.cash += pay; G.done[def.id] = true; G.A.pass();
      G.hud.banner('JOB DONE', `+${Z.money(pay)}${first ? '' : ' (replay)'}`, '#9dffb0', 3200);
      if (Object.keys(G.done).length === Z.MISSIONS.length) setTimeout(() => G.hud.msg('Mama Dee', 'Every job on the island, done. The city is yours, sugar.'), 3500);
      G.persist();
    } else { G.A.fail(); G.hud.banner('JOB FAILED', res, '#ff5a6a', 3000); }
    markers.forEach(m => { m.beam.g.visible = true; m.it.hidden = false; m.paint(); });
  };
  G.missionFail = (reason) => { if (active) finish(reason || 'Job failed.'); };
  G.updateMissions = (dt) => {
    if (!active) return;
    active.t += dt;
    let res = null; try { res = active.ctl.update(dt); } catch (e) { console.error(e); res = 'Something went wrong.'; }
    if (res) finish(res);
  };
  for (const def of Z.MISSIONS) {
    const at = def.at(W);
    const mk = { def };
    mk.paint = () => { mk.beam.m.material.uniforms.c.value.set(G.done[def.id] ? '#7dffa8' : '#ffb36b'); };
    mk.beam = G.beam(at.x, at.z, G.done[def.id] ? '#7dffa8' : '#ffb36b', { r: 1.3, h: 14 });
    mk.it = { x: at.x, z: at.z, r: 3, text: `Start job: <b>${def.icon} ${def.name}</b>`, fn: () => start(def) };
    G.interactables.push(mk.it);
    G.blip(at.x, at.z, G.done[def.id] ? '#7dffa8' : '#ffb36b', def.icon.length > 2 ? '!' : '!');
    markers.push(mk);
  }
  G.onFirstStart = () => {
    if (!Object.keys(G.done).length) setTimeout(() => G.hud.msg('Mama Dee', 'Welcome to Port Azura, sugar. Orange markers are jobs. Walk into one and press E. Check the Jobs tab (Esc) for the list.'), 1200);
  };
};
})();

// Sunset Cup screenshots + interactive playtest.
// Serves game/ over HTTP (module scripts need http, not file://), opens it in
// headless Chromium, takes the 4 staged shots, then plays the real game with
// the keyboard and reports console errors, the score and the phase.
const { chromium } = require('playwright-core');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, 'game');
const SHOTS = [
  { name: '1-title.jpg', query: '?shot=start&seed=20261208' },
  { name: '2-play.jpg', query: '?shot=play&seed=20261208' },
  { name: '3-goal.jpg', query: '?shot=goal&seed=20261208' },
  { name: '4-fulltime.jpg', query: '?shot=end&seed=20261208' },
];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://localhost');
      let p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
      const file = path.join(ROOT, p);
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, body) => {
        if (err) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
        res.end(body);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

(async () => {
  const { server, port } = await serve();
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch();
  const errors = [];
  try {
    // Staged screenshots.
    for (const shot of SHOTS) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      page.on('pageerror', (e) => errors.push(`${shot.name}: ${e}`));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(`${shot.name}: ${m.text()}`); });
      await page.goto(base + '/index.html' + shot.query, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
      await page.waitForTimeout(300);
      const out = path.join(__dirname, 'screenshots', shot.name);
      await page.screenshot({ path: out, type: 'jpeg', quality: 82 });
      const size = fs.statSync(out).size;
      console.log(`shot ${shot.name}: ${size} bytes${size > 262144 ? ' OVER 256KiB!' : ''}`);
      await page.close();
    }

    // Interactive playtest: start the match, run at the goal, shoot.
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', (e) => errors.push(`play: ${e}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`play: ${m.text()}`); });
    await page.goto(base + '/index.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const titlePhase = await page.evaluate(() => window.__game.world.phase);
    console.log('title phase:', titlePhase);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1800);
    const afterKickoff = await page.evaluate(() => ({
      phase: window.__game.world.phase,
      owner: window.__game.world.ball.owner ? window.__game.world.ball.owner.team : null,
    }));
    console.log('after kickoff:', JSON.stringify(afterKickoff));

    // Drive the real keyboard like a player: chase the ball, dribble at the
    // goal, charge and release a shot in range. Up to 75 seconds of play.
    let scored = false;
    const held = new Set();
    async function setKeys(want) {
      for (const key of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) {
        if (want.has(key) && !held.has(key)) { await page.keyboard.down(key); held.add(key); }
        if (!want.has(key) && held.has(key)) { await page.keyboard.up(key); held.delete(key); }
      }
    }
    let charging = false;
    let chargeTicks = 0;
    for (let tick = 0; tick < 750 && !scored; tick++) {
      const s = await page.evaluate(() => {
        const w = window.__game.world;
        const p = w.controlled;
        return {
          phase: w.phase,
          scoreHome: w.scoreHome,
          ball: { x: w.ball.x, y: w.ball.y, owner: w.ball.owner ? w.ball.owner.team : null },
          me: p ? { x: p.x, y: p.y, owner: w.ball.owner === p } : null,
        };
      });
      if (s.scoreHome > 0) { scored = true; break; }
      if (s.phase !== 'play' || !s.me) { await setKeys(new Set()); await page.waitForTimeout(100); continue; }
      const want = new Set();
      const goalX = 960, goalY = 300;
      if (s.me.owner) {
        const dGoal = Math.hypot(s.me.x - goalX, s.me.y - goalY);
        if (dGoal < 230) {
          // Charge the shot for ~0.55s while still running at the goal,
          // then release.
          if (!charging) { charging = true; chargeTicks = 0; await page.keyboard.down('Space'); }
          chargeTicks += 1;
          if (s.me.x < goalX - 10) want.add('KeyD');
          if (chargeTicks >= 6) { await page.keyboard.up('Space'); charging = false; }
        } else {
          if (charging) { await page.keyboard.up('Space'); charging = false; }
          if (s.me.x < goalX - 10) want.add('KeyD');
          if (s.me.y < goalY - 10) want.add('KeyS');
          if (s.me.y > goalY + 10) want.add('KeyW');
        }
      } else {
        if (charging) { await page.keyboard.up('Space'); charging = false; }
        if (s.me.x < s.ball.x - 10) want.add('KeyD');
        if (s.me.x > s.ball.x + 10) want.add('KeyA');
        if (s.me.y < s.ball.y - 10) want.add('KeyS');
        if (s.me.y > s.ball.y + 10) want.add('KeyW');
      }
      await setKeys(want);
      await page.waitForTimeout(100);
    }
    await setKeys(new Set());
    if (charging) await page.keyboard.up('Space');
    const final = await page.evaluate(() => ({
      phase: window.__game.world.phase,
      score: `${window.__game.world.scoreHome}-${window.__game.world.scoreAway}`,
      clock: Math.round(window.__game.world.clock),
    }));
    console.log('playtest final:', JSON.stringify(final), 'scored by playing:', scored);
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
  console.log('console/page errors:', errors.length ? errors : 'none');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

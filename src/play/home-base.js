// HOME BASE — bridge camp, player house interior and magic chest (DRAFT).
// Uses the LEGENDS DEPTHS account token and server-side vault storage.
import { FACE_ROW } from './data.js';
import { images } from './art.js';
import { playMusic, unlockAudio } from './audio.js';
import { HOUSE_GRID, HOUSE_TILE, TOWN_GRID, TOWN_TILE, TOWN_POINTS, TOWN_NPC, TOWN_VENDOR_POS, townSolidAt } from './layouts.js';

const API = '/api/lop/depths';
const TOKEN_KEY = 'lop_depths_token';
const HEROES = [
  { id: 'aldric', name: 'Aldric', title: 'Sunblade' },
  { id: 'lyra', name: 'Lyra', title: 'Tidecaller' },
  { id: 'fenris', name: 'Fenris', title: 'Groveguard' },
  { id: 'sellis', name: 'Sellis', title: 'Stormseer' },
  { id: 'rowan', name: 'Rowan', title: 'Earthward' },
  { id: 'vesper', name: 'Vesper', title: 'Duskblade' },
];
const TOWN_W = 1792;
const TOWN_H = 1344;
// DRAFT pass 12: town blocks, vendor draw positions and town walk collision now live in layouts.js
// (TOWN_WELL_BLOCK, TOWN_STALL_BLOCKS, TOWN_VENDOR_POS, townSolidAt) so the reach guard test shares them.
const TAME_SLOTS = 4;
const HOUSE_W = 384;
const HOUSE_H = 320;
const TILE = 32;
const HOUSE_SOLID_TILES = new Set(['1,1', '3,1', '10,1', '5,3', '7,3', '10,3', '8,5']);

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function loadSprite(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export class HomeBaseClient {
  constructor(game) {
    this.game = game;
    this.token = '';
    try {
      this.token = localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      this.token = '';
    }
    this.character = null;
    this.vault = { gold: 0, loot: [] };
    this.scene = 'town';
    this.player = { x: 116, y: 200, facing: 'down', moving: false };
    this.pressed = new Set();
    this.padDirs = new Set();
    this.door = null;
    this.chestPanel = false;
    this.chestOpen = false;
    this.logLines = [];
    this.busy = false;
    this.clicked = false;
    this.pressedNow = new Set();
    this.lastT = performance.now();
    this.closed = false;
    this.raf = 0;
    this.bgImg = null;
    this.chestImg = null;
    this.townImg = null;

    this.el = document.createElement('div');
    this.el.className = 'lop-depths lop-home';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="hb-wrap">
        <header class="dp-head hb-head">
          <div>
            <p class="dp-kicker">Home base · bridge camp (draft)</p>
            <h2 class="dp-title">HOME BASE</h2>
          </div>
          <button type="button" class="dp-btn dp-btn--ghost" data-hb="close">Close</button>
        </header>
        <div class="hb-auth" id="hb-auth" hidden>
          <p class="dp-lead">Enter your hero name to walk the camp, visit your house and use the magic chest.</p>
          <label class="dp-field" for="hb-name">Hero name
            <input id="hb-name" type="text" maxlength="20" autocomplete="off" spellcheck="false" placeholder="2 to 20 letters" />
          </label>
          <p class="dp-label">Pick a hero</p>
          <div class="hb-heroes" id="hb-heroes" role="radiogroup" aria-label="Hero"></div>
          <p class="dp-error" id="hb-error" hidden></p>
          <div class="dp-lobby__actions">
            <button type="button" class="dp-btn dp-btn--primary" data-hb="enter">Enter Home Base</button>
          </div>
        </div>
        <div class="hb-game" id="hb-game" hidden>
          <div class="hb-hud" id="hb-hud"></div>
          <div class="hb-stage"><canvas id="hb-canvas" aria-label="Home base"></canvas></div>
          <div class="hb-prompt" id="hb-prompt"></div>
          <div class="hb-controls">
            <div class="dp-dpad" role="group" aria-label="Move">
              <button type="button" class="dp-dpad__btn dp-dpad__btn--up" data-hb-dir="up" aria-label="Move up">&#9650;</button>
              <button type="button" class="dp-dpad__btn dp-dpad__btn--left" data-hb-dir="left" aria-label="Move left">&#9664;</button>
              <button type="button" class="dp-dpad__btn dp-dpad__btn--right" data-hb-dir="right" aria-label="Move right">&#9654;</button>
              <button type="button" class="dp-dpad__btn dp-dpad__btn--down" data-hb-dir="down" aria-label="Move down">&#9660;</button>
            </div>
            <div class="hb-act">
              <button type="button" class="dp-btn dp-btn--primary" data-hb="interact">Interact</button>
              <button type="button" class="dp-btn" data-hb="depths" hidden>Legends Depths</button>
            </div>
          </div>
          <div class="hb-log" id="hb-log" role="status" aria-live="polite"></div>
        </div>
        <div class="hb-chest" id="hb-chest" hidden>
          <div class="hb-chest__card">
            <header class="hb-chest__head">
              <strong>Magic Chest</strong>
              <button type="button" class="dp-btn dp-btn--ghost" data-hb="chest-close">Close</button>
            </header>
            <p class="hb-chest__note">Stored items are kept on the server and are safe from duels (draft).</p>
            <div class="hb-chest__cols" id="hb-chest-cols"></div>
            <p class="dp-error" id="hb-chest-err" hidden></p>
            <div class="hb-chest__log" id="hb-chest-log"></div>
          </div>
        </div>
        <div class="hb-chest" id="hb-forge" hidden>
          <div class="hb-chest__card">
            <header class="hb-chest__head">
              <strong>Blacksmith</strong>
              <button type="button" class="dp-btn dp-btn--ghost" data-hb="forge-close">Close</button>
            </header>
            <p class="hb-chest__note">Pick a weapon path, then forge one tier. Cost: 25 + 15 per tier in gold. Max tier 5. Tiers 1–3 unlock a weapon skill; tiers 4–5 add stats.</p>
            <div class="hb-chest__cols" id="hb-forge-cols"></div>
            <div class="hb-chest__log" id="hb-forge-log"></div>
          </div>
        </div>
      </div>
    `;
    this.el.addEventListener('click', (e) => this.onClick(e));
    this.el.addEventListener('pointerdown', (e) => this.onPointer(e, true));
    this.el.addEventListener('pointerup', (e) => this.onPointer(e, false));
    this.el.addEventListener('pointercancel', (e) => this.onPointer(e, false));
    this.onKeyDown = (e) => {
      if (this.el.hidden) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const dir = this.dirFromKey(e.key);
      if (dir) {
        e.preventDefault();
        this.pressed.add(dir);
        return;
      }
      if (e.key === 'e' || e.key === 'E' || e.key === ' ' || e.key === 'Enter') {
        if (this.chestPanel) return;
        e.preventDefault();
        this.doInteract();
      }
    };
    this.onKeyUp = (e) => {
      const dir = this.dirFromKey(e.key);
      if (dir) this.pressed.delete(dir);
    };
    this.onPadUp = () => {
      for (const d of this.padDirs) this.pressed.delete(d);
      this.padDirs.clear();
    };
    this.frame = this.frame.bind(this);
  }

  dirFromKey(key) {
    return { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' }[key] || null;
  }

  // ---------- Open / close ----------

  async open() {
    this.closed = false;
    this.el.hidden = false;
    this.game.ui.el.appendChild(this.el);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointerup', this.onPadUp);
    window.addEventListener('pointercancel', this.onPadUp);
    this.selectedHero = 'aldric';
    this.renderHeroes();
    const [bg, chest, town] = await Promise.all([
      loadSprite('/assets/play/lop-player-house-interior.png'),
      loadSprite('/assets/play/lop-magic-chest-32.png'),
      loadSprite('/assets/play/lop-home-base-bridge-town.webp'),
    ]);
    this.bgImg = bg;
    this.chestImg = chest;
    this.townImg = town;
    await this.trySaved();
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  close() {
    this.closed = true;
    cancelAnimationFrame(this.raf);
    this.el.removeEventListener('click', this.onClick);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointerup', this.onPadUp);
    window.removeEventListener('pointercancel', this.onPadUp);
    this.pressed.clear();
    this.padDirs.clear();
    this.el.remove();
  }

  renderHeroes() {
    const wrap = this.el.querySelector('#hb-heroes');
    wrap.innerHTML = HEROES.map(
      (h) => `<button type="button" class="hb-hero${h.id === this.selectedHero ? ' is-on' : ''}" data-hb-hero="${h.id}">
        <strong>${esc(h.name)}</strong><span>${esc(h.title)}</span></button>`,
    ).join('');
  }

  async trySaved() {
    if (!this.token) {
      this.showAuth();
      return;
    }
    try {
      const res = await fetch(`${API}/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: this.token }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        this.token = '';
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch {
          /* ignore */
        }
        this.showAuth();
        return;
      }
      this.character = data.character;
      await this.loadVault();
      this.enterGame();
    } catch {
      this.showAuth();
      this.setError('Cannot reach the server. Try again.');
    }
  }

  showAuth() {
    this.el.querySelector('#hb-auth').hidden = false;
    this.el.querySelector('#hb-game').hidden = true;
  }

  setError(text) {
    const el = this.el.querySelector('#hb-error');
    el.textContent = text || '';
    el.hidden = !text;
  }

  async register() {
    if (this.busy) return;
    const name = (this.el.querySelector('#hb-name').value || '').trim();
    if (name.length < 2) {
      this.setError('Enter a name with at least 2 letters.');
      return;
    }
    this.busy = true;
    this.setError('');
    try {
      const res = await fetch(`${API}/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, hero: this.selectedHero }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        this.setError(data && data.error === 'name_taken' ? 'That name is taken. Pick another.' : 'Could not enter. Try again.');
        return;
      }
      this.token = data.token;
      try {
        localStorage.setItem(TOKEN_KEY, this.token);
      } catch {
        /* ignore */
      }
      this.character = data.character;
      await this.loadVault();
      this.enterGame();
    } catch {
      this.setError('Cannot reach the server. Try again.');
    } finally {
      this.busy = false;
    }
  }

  enterGame() {
    this.el.querySelector('#hb-auth').hidden = true;
    this.el.querySelector('#hb-game').hidden = false;
    this.scene = 'town';
    this.player = { x: 480, y: 520, facing: 'down', moving: false };
    this.addLog('Welcome to the bridge camp. The house door is north, market centre, forge east, Depths gate south.');
    this.updateHud();
    try {
      unlockAudio();
      playMusic('town');
    } catch {
      /* music is optional */
    }
  }

  // ---------- Server (vault + forge) ----------

  async loadVault() {
    if (!this.token) return;
    try {
      const res = await fetch(`${API}/vault?token=${encodeURIComponent(this.token)}`);
      const data = await res.json();
      if (data && data.ok) {
        this.vault = data.vault || { gold: 0, loot: [] };
        if (data.character) this.character = data.character;
      }
    } catch {
      /* keep local copy */
    }
  }

  async vaultAction(payload) {
    if (!this.token || this.busy) return;
    this.busy = true;
    const errEl = this.el.querySelector('#hb-chest-err');
    errEl.hidden = true;
    try {
      const res = await fetch(`${API}/vault`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: this.token, ...payload }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        errEl.textContent = data && data.error === 'not_enough_gold' ? 'Not enough gold.' : data && data.error === 'tame_roster_full' ? `Tame roster is full (${TAME_SLOTS}/${TAME_SLOTS}). The egg is kept.` : 'That did not work.';
        errEl.hidden = false;
        // DRAFT pass 12: re-read server state so a failed action never leaves the panel stale.
        await this.loadVault();
        this.renderChest();
        this.updateHud();
        return;
      }
      this.vault = data.vault || this.vault;
      if (data.character) this.character = data.character;
      for (const ev of data.events || []) if (ev.text) this.chestLog(ev.text);
      this.renderChest();
      this.updateHud();
    } catch {
      errEl.textContent = 'Cannot reach the server.';
      errEl.hidden = false;
    } finally {
      this.busy = false;
    }
  }

  openForge() {
    this.renderForge();
    const m = this.el.querySelector('#hb-forge');
    if (m) m.hidden = false;
  }

  renderForge(logText) {
    const c = this.character || {};
    const tier = c.weaponTier || 0;
    const MAX_TIER = c.maxWeaponTier || 5;
    const atMax = tier >= MAX_TIER;
    const cost = atMax ? 0 : 25 + 15 * tier;
    const cur = c.weaponPath || 'blade';
    const cols = this.el.querySelector('#hb-forge-cols');
    if (!cols) return;
    const eq = (slot) => {
      const e = (c.equipment || []).find((x) => x.slot === slot);
      return e ? ` (equipped: ${e.name})` : '';
    };
    const has = (id) => (c.equipment || []).some((x) => x && x.id === id);
    const paths = [
      ['blade', 'Blade', '+2 ATK per tier. Skills: Cleave (1), Tempest Edge (2), Renewing Ward (3).'],
      ['aegis', 'Aegis', '+2 DEF and +4 HP per tier. Skills: Shield Bash (1), Bulwark Wave (2), Renewing Ward (3).'],
      ['staff', 'Staff', '+1 ATK and +4 PP per tier. Skills: Arcane Bolt (1), Starfall (2), Mend Light (3).'],
    ];
    cols.innerHTML =
      paths
        .map(
          ([id, name, desc]) =>
            `<button type="button" class="hb-forge__opt${id === cur ? ' is-on' : ''}" data-hb="forge-pick" data-path="${id}"><strong>${name}</strong><span>${desc}</span></button>`,
        )
        .join('') +
      (atMax
        ? `<button type="button" class="dp-cmd hb-hatch" disabled>Weapon at max tier (${MAX_TIER})</button>`
        : `<button type="button" class="dp-cmd dp-cmd--primary hb-hatch" data-hb="forge-do" data-path="${cur}">Forge ${paths.find((p) => p[0] === cur)[1]} tier ${tier + 1} for ${cost} gold</button>`) +
      `<p class="hb-chest__note">Equipment slots</p>` +
      `<button type="button" class="dp-cmd hb-hatch" data-hb="forge-equip" data-item="oak-ward" ${has('oak-ward') ? 'disabled' : ''}>Armor: Oak Ward (+4 DEF) — 20 gold${eq('armor')}</button>` +
      `<button type="button" class="dp-cmd hb-hatch" data-hb="forge-equip" data-item="sun-charm" ${has('sun-charm') ? 'disabled' : ''}>Charm: Sun Charm (+12 HP) — 18 gold${eq('charm')}</button>` +
      `<button type="button" class="dp-cmd hb-hatch" data-hb="forge-equip" data-item="sun-beads" ${has('sun-beads') ? 'disabled' : ''}>Trinket: Sun Beads (+2 ATK) — 26 gold${eq('trinket')}</button>` +
      `<button type="button" class="dp-cmd hb-hatch" data-hb="forge-equip" data-item="moss-boots" ${has('moss-boots') ? 'disabled' : ''}>Boots: Moss Boots (+2 SPD) — 22 gold${eq('boots')}</button>` +
      `<button type="button" class="dp-cmd hb-hatch" data-hb="forge-quest">${c.quests && c.quests.smith ? 'Blacksmith quest: done' : 'Blacksmith quest: hand in 1 Depth Crystal for 25 gold'}</button>`;
    const log = this.el.querySelector('#hb-forge-log');
    if (log && logText !== undefined) log.textContent = logText;
  }

  async forge(path) {
    if (!this.token || this.busy) return;
    this.busy = true;
    try {
      const res = await fetch(`${API}/forge`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: this.token, path: path || undefined }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        const msg = data && data.error === 'not_enough_gold' ? `The smith needs ${data.cost || 25} gold for the next weapon upgrade.` : data && data.error === 'forge_max' ? `Your weapon is already at the maximum tier (${data.maxTier || this.character?.maxWeaponTier || 5}).` : 'The smith cannot help now.';
        this.addLog(msg);
        this.renderForge(msg);
        return;
      }
      this.character = data.character || this.character;
      const p = data.weaponPath || 'blade';
      const msg = data.weaponTier <= 3 ? `Forged ${p} tier ${data.weaponTier}. Your battle skills now include the tier ${data.weaponTier} skill.` : `Forged ${p} tier ${data.weaponTier}. Your weapon stats rise.`;
      this.addLog(msg);
      this.renderForge(msg);
      this.updateHud();
    } catch {
      this.addLog('Cannot reach the server.');
    } finally {
      this.busy = false;
    }
  }

  async buyHerb() {
    if (!this.token || this.busy) return;
    this.busy = true;
    try {
      const res = await fetch(`${API}/shop`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: this.token, itemId: 'healing-herb' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        this.addLog(data && data.error === 'not_enough_gold' ? 'The potion seller wants 5 gold for a Healing Herb.' : 'The market is closed right now.');
        return;
      }
      this.character = data.character || this.character;
      this.addLog(data.text || 'Bought 1 Healing Herb for 5 gold.');
      this.updateHud();
    } catch {
      this.addLog('Cannot reach the server.');
    } finally {
      this.busy = false;
    }
  }

  async completeQuest(npc, quiet) {
    if (!this.token || this.busy) return false;
    this.busy = true;
    try {
      const res = await fetch(`${API}/quest`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: this.token, npc }) });
      const data = await res.json();
      if (res.ok && data.ok) {
        this.character = data.character || this.character;
        const msg = data.text || 'Quest done.';
        this.addLog(msg);
        this.renderForge(msg);
        this.updateHud();
        return true;
      }
      if (!quiet) {
        const hints = {
          produce: 'Produce Seller quest: bring 1 Iron Shard (from Depths foes) for 12 gold.',
          potion: 'Potion Seller quest: bring 1 Ether Drop for 15 gold.',
          smith: 'Blacksmith quest: bring 1 Depth Crystal for 25 gold.',
        };
        this.addLog(data && data.error === 'quest_done' ? 'That quest is already done.' : hints[npc] || 'Quest not ready.');
      }
      return false;
    } catch {
      if (!quiet) this.addLog('Cannot reach the server.');
      return false;
    } finally {
      this.busy = false;
    }
  }

  async potionInteract() {
    const done = await this.completeQuest('potion', true);
    if (!done) this.buyHerb();
  }

  async buyEquip(itemId) {
    if (!this.token || this.busy) return;
    this.busy = true;
    try {
      const res = await fetch(`${API}/shop`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: this.token, itemId }) });
      const data = await res.json();
      const msg = res.ok && data.ok ? data.text || 'Equipped.' : data && data.error === 'not_enough_gold' ? `The smith wants ${data.price} gold for that.` : data && data.error === 'already_equipped' ? 'That gear is already equipped.' : 'The smith cannot help now.';
      if (res.ok && data.ok) this.character = data.character || this.character;
      this.addLog(msg);
      this.renderForge(msg);
      this.updateHud();
    } catch {
      this.addLog('Cannot reach the server.');
    } finally {
      this.busy = false;
    }
  }

  // Equip a gear drop from carried loot (DRAFT).
  async equipItem(itemId) {
    if (!this.token || this.busy) return;
    this.busy = true;
    try {
      const res = await fetch(`${API}/equip`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: this.token, itemId }) });
      const data = await res.json();
      if (res.ok && data.ok) {
        this.character = data.character || this.character;
        this.addLog(data.text || 'Equipped.');
        this.renderChest();
        this.updateHud();
      } else {
        this.addLog('That item cannot be equipped.');
      }
    } catch {
      this.addLog('Cannot reach the server.');
    } finally {
      this.busy = false;
    }
  }

  // ---------- UI helpers ----------

  addLog(text) {
    this.logLines.push(text);
    this.logLines = this.logLines.slice(-3);
    const el = this.el.querySelector('#hb-log');
    if (el) el.textContent = this.logLines[this.logLines.length - 1] || '';
    setTimeout(() => {
      if (el && el.textContent === text && this.logLines[this.logLines.length - 1] === text) {
        el.textContent = '';
        this.logLines.pop();
      }
    }, 4000);
  }

  chestLog(text) {
    const el = this.el.querySelector('#hb-chest-log');
    if (!el) return;
    el.textContent = text;
  }

  updateHud() {
    const c = this.character;
    if (!c) return;
    const hud = this.el.querySelector('#hb-hud');
    hud.innerHTML = `
      <strong>${esc(c.name)}</strong>
      <span>Lv ${c.level}</span>
      <span>HP ${Math.max(0, Math.ceil(c.hp))}/${c.maxHp}</span>
      <span>PP ${Math.max(0, Math.ceil(c.pp))}/${c.maxPp}</span>
      <span>ATK ${c.attackPower ?? c.atk}</span>
      <span>Gold ${c.gold || 0}</span>
      <span>Depth ${c.depth}${c.deepestDepth ? ` (best ${c.deepestDepth})` : ''}</span>
    `;
    this.updatePrompt();
  }

  promptFor() {
    if (!this.character) return '';
    const p = this.player;
    if (this.scene === 'house') {
      if (this.nearChest()) return 'Interact: open the Magic Chest';
      if (this.nearHouseDoor()) return 'Interact or walk down: exit the house';
      return 'Walk to the chest at the east end of the rug.';
    }
    if (this.nearHouseDoor()) return 'Interact or walk up: enter your house';
    // DRAFT pass 16 (Hour 8, F38): prompts change once a one-time quest is done.
    const quests = this.character.quests || {};
    if (this.nearProduce()) return quests.produce ? 'Interact: Produce Seller — quest done' : 'Interact: Produce Seller — bring 1 Iron Shard (12 gold)';
    if (this.nearPotion()) return quests.potion ? 'Interact: Potion Seller — buy Healing Herb (5 gold)' : 'Interact: Potion Seller — buy Healing Herb (5 gold) or hand in Ether Drop (15 gold)';
    if (this.nearSmith()) {
      const tier = this.character.weaponTier || 0;
      const weapon = tier >= (this.character.maxWeaponTier || 5) ? 'weapon at max tier' : `weapon ${25 + 15 * tier} gold`;
      return `Interact: Blacksmith — ${weapon}, armor, charm${quests.smith ? ' (quest done)' : ', quest'}`;
    }
    if (this.nearGate()) return 'Interact: enter LEGENDS DEPTHS';
    if (this.nearPoint(TOWN_POINTS.northExit, 110)) return 'North path to the main world (opens in a later draft)';
    return 'House NW · Market centre · Blacksmith NE · Depths gate south';
  }

  updatePrompt() {
    const el = this.el.querySelector('#hb-prompt');
    if (el) el.textContent = this.promptFor();
  }

  // ---------- Location tests ----------

  nearPoint(pt, range) {
    const p = this.player;
    return Math.hypot(p.x - pt.x, p.y - pt.y) <= range;
  }

  nearHouseDoor() {
    const p = this.player;
    if (this.scene === 'house') return p.x > 170 && p.x < 260 && p.y > 190 && p.y < 324;
    return this.nearPoint(TOWN_POINTS.houseDoor, 52);
  }

  nearProduce() {
    return this.scene === 'town' && this.nearPoint(TOWN_NPC.produce.interact, 60);
  }

  nearPotion() {
    return this.scene === 'town' && this.nearPoint(TOWN_NPC.potion.interact, 64);
  }

  nearMarket() {
    return this.nearProduce() || this.nearPotion();
  }

  nearChest() {
    // DRAFT Navi report #10: standing west-adjacent (tile 7,5 centre 240,176) gave no prompt.
    // Cover every walkable tile adjacent to the chest tile (8,5): west (240,176), north (272,144),
    // east (304,176) and south (272,208).
    const p = this.player;
    return p.x > 200 && p.x < 344 && p.y > 118 && p.y < 244;
  }

  nearSmith() {
    return this.scene === 'town' && this.nearPoint(TOWN_NPC.smith.interact, 68);
  }

  nearGate() {
    return this.scene === 'town' && this.nearPoint(TOWN_POINTS.depthsGate, 52);
  }

  // ---------- Input ----------

  onPointer(event, down) {
    const btn = event.target instanceof Element ? event.target.closest('[data-hb-dir]') : null;
    if (!btn) return;
    event.preventDefault();
    const dir = btn.getAttribute('data-hb-dir');
    if (down) {
      // Hold stays active until the pointer is released anywhere (Navi report #3: D-pad tiny steps).
      this.pressed.add(dir);
      this.padDirs.add(dir);
    } else {
      this.pressed.delete(dir);
      this.padDirs.delete(dir);
    }
  }

  async onClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const equipBtn = target.closest('[data-hb-equip]');
    if (equipBtn) {
      this.equipItem(equipBtn.getAttribute('data-hb-equip'));
      return;
    }
    const forgeBtn = target.closest('[data-hb="forge-pick"], [data-hb="forge-do"], [data-hb="forge-close"], [data-hb="forge-equip"], [data-hb="forge-quest"]');
    if (forgeBtn) {
      const kind = forgeBtn.getAttribute('data-hb');
      if (kind === 'forge-close') {
        const m = this.el.querySelector('#hb-forge');
        if (m) m.hidden = true;
      } else if (kind === 'forge-equip') {
        this.buyEquip(forgeBtn.getAttribute('data-item'));
      } else if (kind === 'forge-quest') {
        this.completeQuest('smith');
      } else {
        this.forge(forgeBtn.getAttribute('data-path'));
      }
      return;
    }
    const heroBtn = target.closest('[data-hb-hero]');
    if (heroBtn) {
      this.selectedHero = heroBtn.getAttribute('data-hb-hero');
      this.renderHeroes();
      return;
    }
    const actionEl = target.closest('[data-hb]');
    if (!actionEl) {
      const vbtn = target.closest('[data-hb-vault]');
      if (vbtn) {
        const kind = vbtn.getAttribute('data-hb-vault');
        const amount = Number(vbtn.getAttribute('data-amount')) || 0;
        if (kind === 'deposit-gold') this.vaultAction({ action: 'deposit-gold', amount: amount || 10 });
        else if (kind === 'withdraw-gold') this.vaultAction({ action: 'withdraw-gold', amount: amount || 10 });
        else if (kind === 'deposit-all-gold') this.vaultAction({ action: 'deposit-gold', amount: this.character?.gold || 0 });
        else if (kind === 'withdraw-all-gold') this.vaultAction({ action: 'withdraw-gold', amount: this.vault.gold || 0 });
        else if (kind === 'hatch-egg') this.vaultAction({ action: 'hatch-egg' });
        return;
      }
      const ibtn = target.closest('[data-hb-item]');
      if (ibtn) {
        this.vaultAction({ action: ibtn.getAttribute('data-hb-item'), itemId: ibtn.getAttribute('data-id'), qty: 1 });
      }
      return;
    }
    const act = actionEl.getAttribute('data-hb');
    if (act === 'close') this.game.closeHomeBase();
    else if (act === 'enter') this.register();
    else if (act === 'interact') this.doInteract();
    else if (act === 'chest-close') {
      this.chestPanel = false;
      this.el.querySelector('#hb-chest').hidden = true;
      this.chestOpen = false;
      this.lastT = performance.now();
    } else if (act === 'depths') {
      this.game.closeHomeBase();
      this.game.openDepths();
    }
  }

  doInteract() {
    if (this.closed || !this.character || this.door || this.chestPanel) return;
    if (this.scene === 'town') {
      if (this.nearHouseDoor()) this.startDoor('enter-house');
      else if (this.nearProduce()) this.completeQuest('produce');
      else if (this.nearPotion()) this.potionInteract();
      else if (this.nearSmith()) this.openForge();
      else if (this.nearGate()) {
        this.game.closeHomeBase();
        this.game.openDepths();
      } else this.addLog('Nothing to use here. Move closer to a door or prop.');
      return;
    }
    if (this.scene === 'house') {
      if (this.nearChest()) this.openChest();
      else if (this.nearHouseDoor()) this.startDoor('exit-house');
      else this.addLog('Move to the magic chest or the exit door.');
    }
  }

  // ---------- Door transitions (steer to centre, 4 frames, fade, no clip) ----------

  startDoor(kind) {
    const targetX = kind === 'enter-house' ? TOWN_POINTS.houseDoor.x : 192;
    this.door = { kind, t: 0, targetX, phase: 'open' };
    this.player.moving = false;
    this.pressed.clear();
  }

  updateDoor(dt) {
    const d = this.door;
    if (!d) return;
    d.t += dt;
    const p = this.player;
    const dx = d.targetX - p.x;
    if (Math.abs(dx) > 1 && d.t < 0.36) p.x += Math.max(-140 * dt, Math.min(140 * dt, dx));
    if (d.kind === 'enter-house' || d.kind === 'exit-house') {
      const speed = 90;
      if (d.t >= 0.36 && d.t < 0.62) {
        if (d.kind === 'enter-house') p.y += speed * dt;
        else p.y -= speed * dt;
      }
    }
    if (d.t >= 0.74) {
      this.door = null;
      if (d.kind === 'enter-house') {
        this.scene = 'house';
        // Spawn two tiles north of the exit trigger so holding S does not exit at once (Navi report #3).
        this.player = { x: 176, y: 200, facing: 'up', moving: false };
        this.addLog('Inside your house. The magic chest is east of the rug.');
      } else {
        this.scene = 'town';
        this.player = { x: 480, y: 520, facing: 'down', moving: false };
        this.addLog('Back outside in the bridge camp.');
      }
      this.updateHud();
    }
  }

  // ---------- Movement ----------

  // Tile-grid collision from Navi's JSON bundle 2026-12-17 08:46 UTC: '1' = solid, '0' or '2' = walkable.
  inGrid(grid, tile, x, y) {
    const col = Math.floor(x / tile);
    const row = Math.floor(y / tile);
    if (row < 0 || row >= grid.length || col < 0 || col >= grid[0].length) return '1';
    return grid[row][col];
  }

  solidTown(x, y) {
    // DRAFT pass 12: same feet-box rule as before, now owned by layouts.js (townSolidAt) and covered by
    // src/play/home-base-reach.test.js.
    return townSolidAt(x, y);
  }

  solidHouse(x, y) {
    const r = 7;
    for (const [dx, dy] of [[-r, -4], [r, -4], [-r, 4], [r, 4], [0, 0]]) {
      if (this.inGrid(HOUSE_GRID, HOUSE_TILE, x + dx, y + dy) === '1') return true;
    }
    return false;
  }

  move(dt) {
    if (this.door || this.chestPanel) return;
    const p = this.player;
    let dir = null;
    for (const d of ['up', 'down', 'left', 'right']) {
      if (this.pressed.has(d)) {
        dir = d;
        break;
      }
    }
    if (!dir) {
      p.moving = false;
      return;
    }
    p.facing = dir;
    const speed = this.scene === 'house' ? 84 : 220;
    const dx = dir === 'left' ? -speed * dt : dir === 'right' ? speed * dt : 0;
    const dy = dir === 'up' ? -speed * dt : dir === 'down' ? speed * dt : 0;
    const solid = this.scene === 'house' ? (x, y) => this.solidHouse(x, y) : (x, y) => this.solidTown(x, y);
    let moved = false;
    if (dx && !solid(p.x + dx, p.y)) {
      p.x += dx;
      moved = true;
    }
    if (dy && !solid(p.x, p.y + dy)) {
      p.y += dy;
      moved = true;
    }
    p.moving = moved;
    // Auto-trigger doors when walking into the trigger in front of them.
    if (this.scene === 'house' && dir === 'down' && this.nearHouseDoor() && p.y >= 276) this.startDoor('exit-house');
    if (this.scene === 'town' && dir === 'up' && this.nearHouseDoor() && p.y <= 470) this.startDoor('enter-house');
  }

  // ---------- Chest panel ----------

  openChest() {
    this.chestPanel = true;
    this.chestOpen = true;
    this.pressed.clear();
    this.el.querySelector('#hb-chest').hidden = false;
    this.chestLog('');
    this.renderChest();
  }

  renderChest() {
    const c = this.character || { gold: 0, loot: [] };
    const v = this.vault || { gold: 0, loot: [] };
    const car = c.loot || [];
    const stored = v.loot || [];
    const rows = (list, action, empty) =>
      list.length
        ? list
            .map(
              (i) => `<div class="hb-row"><span>${esc(i.name || i.id)} <small>x${i.qty || 1}</small></span>
                ${['bark-armor', 'spark-trinket', 'wind-boots'].includes(i.id) ? `<button type="button" class="dp-cmd" data-hb-equip="${esc(i.id)}">Equip</button>` : ''}
                <button type="button" class="dp-cmd" data-hb-item="${action}" data-id="${esc(i.id)}">${action === 'deposit-item' ? 'Store 1' : 'Take 1'}</button></div>`,
            )
            .join('')
        : `<p class="hb-empty">${empty}</p>`;
    const hasEgg = car.some((i) => i.id === 'tame-egg-husk');
    const rosterFull = (c.tames || []).length >= TAME_SLOTS;
    this.el.querySelector('#hb-chest-cols').innerHTML = `
      <div class="hb-col">
        <h4>Carried</h4>
        <div class="hb-row"><span>Gold <strong>${c.gold || 0}</strong></span>
          <span class="hb-row__btns">
            <button type="button" class="dp-cmd" data-hb-vault="deposit-gold" data-amount="10">Store 10</button>
            <button type="button" class="dp-cmd" data-hb-vault="deposit-all-gold">Store all</button>
          </span>
        </div>
        ${rows(car, 'deposit-item', 'No loot carried.')}
        ${hasEgg && !rosterFull ? '<button type="button" class="dp-cmd dp-cmd--primary hb-hatch" data-hb-vault="hatch-egg">Hatch Hollow Husk Egg into a Tame</button>' : ''}
        ${hasEgg && rosterFull ? '<p class="hb-empty">Tame roster is full. The egg stays safe in your bag until a slot is free.</p>' : ''}
        <h4 class="hb-sub">Tames (${(c.tames || []).length}/${TAME_SLOTS})</h4>
        ${(c.tames || []).length ? (c.tames || []).map((t) => `<div class="hb-row"><span>${esc(t.name)} <small>Lv ${t.level || 1}</small></span></div>`).join('') : '<p class="hb-empty">No Tames yet. Find an egg in the Depths.</p>'}
      </div>
      <div class="hb-col">
        <h4>Chest (server saved)</h4>
        <div class="hb-row"><span>Gold <strong>${v.gold || 0}</strong></span>
          <span class="hb-row__btns">
            <button type="button" class="dp-cmd" data-hb-vault="withdraw-gold" data-amount="10">Take 10</button>
            <button type="button" class="dp-cmd" data-hb-vault="withdraw-all-gold">Take all</button>
          </span>
        </div>
        ${rows(stored, 'withdraw-item', 'The chest is empty.')}
        <p class="hb-empty">Weapon: ${esc(c.weaponPath || 'blade')} tier ${c.weaponTier || 0} · ATK ${c.attackPower ?? c.atk}${c.defensePower != null ? ` · DEF ${c.defensePower}` : ''}</p>
        <p class="hb-empty">Equipment: ${(c.equipment || []).length ? (c.equipment || []).map((e) => `${esc(e.slot)}: ${esc(e.name)}`).join(' · ') : 'none (buy at the blacksmith)'}</p>
        <p class="hb-empty">Quests: ${['produce', 'potion', 'smith'].map((q) => `${q} ${c.quests && c.quests[q] ? 'done' : 'open'}`).join(' · ')}</p>
      </div>
    `;
  }

  // ---------- Loop / drawing ----------

  frame(now) {
    if (this.closed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastT) / 1000));
    this.lastT = now;
    if (!this.el.querySelector('#hb-game').hidden) {
      this.syncPressedNow();
      this.updateDoor(dt);
      this.move(dt);
      this.updatePrompt();
      this.draw(now / 1000);
    }
    this.raf = requestAnimationFrame(this.frame);
  }

  syncPressedNow() {
    for (const d of this.pressedNow) this.pressed.add(d);
    this.pressedNow.clear();
  }

  draw(t) {
    const canvas = this.el.querySelector('#hb-canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.save();
    if (this.scene === 'town') {
      const viewW = 760;
      const viewH = 560;
      const scale = Math.max(rect.width / viewW, rect.height / viewH);
      const halfW = rect.width / 2 / scale;
      const halfH = rect.height / 2 / scale;
      const p = this.player;
      const camX = Math.max(halfW - 24, Math.min(TOWN_W - halfW + 24, p.x));
      const camY = Math.max(halfH - 24, Math.min(TOWN_H - halfH + 24, p.y));
      ctx.translate(rect.width / 2 - camX * scale, rect.height / 2 - camY * scale);
      ctx.scale(scale, scale);
      this.drawTownScene(ctx, t);
      this.drawPlayer(ctx, t);
      if (this.door) this.drawDoorFade(ctx, TOWN_W, TOWN_H);
    } else {
      const scale = Math.min(rect.width / HOUSE_W, rect.height / HOUSE_H);
      const offX = (rect.width - HOUSE_W * scale) / 2;
      const offY = (rect.height - HOUSE_H * scale) / 2;
      ctx.translate(offX, offY);
      ctx.scale(scale, scale);
      this.drawHouse(ctx, t);
      this.drawPlayer(ctx, t);
      if (this.door) this.drawDoorFade(ctx, HOUSE_W, HOUSE_H);
    }
    ctx.restore();
  }

  drawDoorOpen(ctx, x, y, w, h, progress) {
    // Small arched doorway that opens over 4 frames when progress goes 0 -> 1.
    const open = Math.min(1, Math.max(0, progress)) * h * 0.82;
    ctx.fillStyle = '#1b130c';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 3);
    ctx.fillStyle = '#3b2a19';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f2c768';
    ctx.fillRect(x + w - Math.max(4, open * 0.12), y + 3, Math.max(2, open * 0.12), h - 6);
    if (open > 2) {
      ctx.fillStyle = 'rgba(255,214,130,0.85)';
      ctx.fillRect(x - 2, y - 2 + (h - open) * 0, w + 4, 3);
    }
  }

  drawDoorFade(ctx, worldW, worldH) {
    if (!this.door) return;
    const d = this.door;
    const a = Math.max(0, Math.min(1, (d.t - 0.55) / 0.24));
    ctx.fillStyle = `rgba(5,4,8,${a})`;
    ctx.fillRect(0, 0, worldW, worldH);
  }

  drawTownScene(ctx, t) {
    const tag = (x, y, text, color = '#fff3d6') => {
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(text).width + 22;
      ctx.fillStyle = 'rgba(10,8,6,0.74)';
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(x - tw / 2, y - 22, tw, 32, 8);
        ctx.fill();
      } else ctx.fillRect(x - tw / 2, y - 22, tw, 32);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y + 2);
    };
    if (this.townImg) ctx.drawImage(this.townImg, 0, 0, TOWN_W, TOWN_H);
    else {
      ctx.fillStyle = '#2c3a27';
      ctx.fillRect(0, 0, TOWN_W, TOWN_H);
    }
    const glow = (x, y, r, rgb, a) => {
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    // One clock for all town motion: forge fire, campfire, gate portal, lantern, smoke.
    glow(1455, 250, 130, '255,150,70', 0.18 + 0.1 * Math.sin(t * 8));
    glow(510, 1110, 120, '255,160,80', 0.16 + 0.1 * Math.sin(t * 7 + 1));
    glow(1120, 1120, 150, '130,170,255', 0.2 + 0.14 * Math.sin(t * 3));
    glow(440, 350, 70, '255,220,140', 0.25 + 0.12 * Math.sin(t * 4));
    for (let i = 0; i < 4; i += 1) {
      const life = (((t * 0.25 + i * 0.25) % 1) + 1) % 1;
      ctx.fillStyle = `rgba(230,230,235,${0.24 * (1 - life)})`;
      ctx.beginPath();
      ctx.arc(232 + life * 40, 74 - life * 90, 14 + life * 16, 0, Math.PI * 2);
      ctx.fill();
    }
    // DRAFT (Navi report #7/#8): the old code drew the hero sprite sheet on the market awnings, which looked like
    // duplicate hero heads/bodies. Draw distinct vendor figures on the ground in front of the stalls instead.
    const vendor = (x, y, style, name) => {
      const bob = Math.sin(t * 2.2 + x * 0.01) * 1.6;
      const top = y - 44 + bob;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(x, y + 26, 27, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      const skin = '#e7b98f';
      const robe = style === 'produce' ? '#3f6b3a' : style === 'potion' ? '#2f4f8f' : '#4a3a2c';
      const apron = style === 'produce' ? '#a53a2c' : style === 'potion' ? '#d8d2e8' : '#7a4a22';
      const hat = style === 'produce' ? '#d9b25a' : style === 'potion' ? '#5b3f9a' : '#2b2b2e';
      // body robe
      ctx.fillStyle = robe;
      ctx.beginPath();
      ctx.moveTo(x - 15, top + 22);
      ctx.quadraticCurveTo(x - 22, y + 6, x - 18, y + 24);
      ctx.lineTo(x + 18, y + 24);
      ctx.quadraticCurveTo(x + 22, y + 6, x + 15, top + 22);
      ctx.closePath();
      ctx.fill();
      // apron
      ctx.fillStyle = apron;
      ctx.beginPath();
      ctx.moveTo(x - 9, top + 26);
      ctx.lineTo(x + 9, top + 26);
      ctx.lineTo(x + 11, y + 22);
      ctx.lineTo(x - 11, y + 22);
      ctx.closePath();
      ctx.fill();
      // arms
      ctx.fillStyle = robe;
      ctx.beginPath();
      ctx.ellipse(x - 18, top + 30, 6, 11, 0.25, 0, Math.PI * 2);
      ctx.ellipse(x + 18, top + 30, 6, 11, -0.25, 0, Math.PI * 2);
      ctx.fill();
      // head
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(x, top + 8, 11, 0, Math.PI * 2);
      ctx.fill();
      // hair / hat
      if (style === 'produce') {
        ctx.fillStyle = hat;
        ctx.beginPath();
        ctx.ellipse(x, top + 1, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x, top - 4, 12, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b2f24';
        ctx.fillRect(x - 12, top - 5, 24, 3);
      } else if (style === 'potion') {
        ctx.fillStyle = hat;
        ctx.beginPath();
        ctx.moveTo(x - 14, top + 1);
        ctx.lineTo(x + 14, top + 1);
        ctx.lineTo(x + 2, top - 24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e8d27a';
        ctx.fillRect(x - 14, top - 1, 28, 4);
      } else {
        ctx.fillStyle = hat;
        ctx.beginPath();
        ctx.arc(x, top + 3, 11.5, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      // eyes
      ctx.fillStyle = '#2a1c14';
      ctx.beginPath();
      ctx.arc(x - 4, top + 9, 1.4, 0, Math.PI * 2);
      ctx.arc(x + 4, top + 9, 1.4, 0, Math.PI * 2);
      ctx.fill();
      if (this.nearMarket() || this.nearSmith()) tag(x, y - 54, name, '#ffe3a8');
    };
    vendor(TOWN_VENDOR_POS.produce.x, TOWN_VENDOR_POS.produce.y, 'produce', 'Produce Seller');
    vendor(TOWN_VENDOR_POS.potion.x, TOWN_VENDOR_POS.potion.y, 'potion', 'Potion Seller');
    vendor(TOWN_VENDOR_POS.smith.x, TOWN_VENDOR_POS.smith.y, 'smith', 'Blacksmith');
    if (this.nearHouseDoor() && !this.door) tag(TOWN_POINTS.houseDoor.x, TOWN_POINTS.houseDoor.y - 56, 'Your House', '#ffe3a8');
    const qDone = this.character.quests || {};
    if (this.nearProduce()) tag(TOWN_POINTS.marketFront.x, TOWN_POINTS.marketFront.y - 56, qDone.produce ? 'Produce Seller · quest done' : 'Produce Seller · Interact: hand in Iron Shard', '#ffe3a8');
    if (this.nearPotion()) tag(TOWN_POINTS.potionFront.x, TOWN_POINTS.potionFront.y - 56, qDone.potion ? 'Potion Seller · Interact: buy herb' : 'Potion Seller · Interact: buy herb / hand in Ether Drop', '#ffe3a8');
    if (this.nearSmith()) tag(TOWN_POINTS.forgeFront.x, TOWN_POINTS.forgeFront.y - 56, qDone.smith ? 'Blacksmith · Interact: forge, armor, charm' : 'Blacksmith · Interact: forge, armor, charm, quest', '#ffcf9a');
    if (this.nearGate()) tag(TOWN_POINTS.depthsGate.x, TOWN_POINTS.depthsGate.y - 60, 'LEGENDS DEPTHS Gate', '#e3ccff');
    if (this.nearPoint(TOWN_POINTS.northExit, 110)) tag(TOWN_POINTS.northExit.x, 60, 'To the main world (later)', '#cfd7e6');
  }

  drawTown(ctx, t) {
    // Ground
    const g = ctx.createLinearGradient(0, 0, 0, TOWN_H);
    g.addColorStop(0, '#2c3a27');
    g.addColorStop(0.5, '#33422c');
    g.addColorStop(1, '#2a3524');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, TOWN_W, TOWN_H);
    // Stone road south gate -> north path
    ctx.fillStyle = '#6f6658';
    ctx.fillRect(196, 0, 88, TOWN_H);
    for (let y = 0; y < TOWN_H; y += 24) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(196, y, 88, 2);
      for (let x = 200; x < 284; x += 22) ctx.fillRect(x, y, 2, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(196, y, 88, 2);
    }
    // Side path to the house door
    ctx.fillStyle = '#6a6154';
    ctx.fillRect(104, 178, 100, 26);
    const tag = (x, y, text, color = '#f6ecd8') => {
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(text).width + 10;
      ctx.fillStyle = 'rgba(10,8,6,0.72)';
      ctx.fillRect(x - tw / 2, y - 10, tw, 14);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y + 1);
    };
    // North gate to the main world
    ctx.fillStyle = '#2b2f38';
    ctx.fillRect(188, 0, 104, 16);
    ctx.fillStyle = '#c9a35a';
    ctx.fillRect(196, 6, 88, 4);
    tag(240, 34, 'To the main world (later)', '#cfd7e6');
    // House (NW)
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(121, 180, 92, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9b592';
    ctx.fillRect(44, 78, 154, 92);
    ctx.fillStyle = '#8a5a3a';
    ctx.beginPath();
    ctx.moveTo(30, 80);
    ctx.lineTo(121, 34);
    ctx.lineTo(212, 80);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a5714a';
    ctx.beginPath();
    ctx.moveTo(30, 80);
    ctx.lineTo(121, 34);
    ctx.lineTo(121, 46);
    ctx.lineTo(46, 80);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3c2a1a';
    ctx.lineWidth = 3;
    ctx.strokeRect(44, 78, 154, 92);
    // Windows
    ctx.fillStyle = '#7fc4e8';
    ctx.fillRect(62, 96, 28, 26);
    ctx.fillRect(156, 96, 28, 26);
    ctx.strokeStyle = '#4b331e';
    ctx.lineWidth = 2;
    ctx.strokeRect(62, 96, 28, 26);
    ctx.strokeRect(156, 96, 28, 26);
    ctx.beginPath();
    ctx.moveTo(76, 96);
    ctx.lineTo(76, 122);
    ctx.moveTo(62, 109);
    ctx.lineTo(90, 109);
    ctx.moveTo(170, 96);
    ctx.lineTo(170, 122);
    ctx.moveTo(156, 109);
    ctx.lineTo(184, 109);
    ctx.stroke();
    // House door with 4-frame open
    const doorP = this.door && this.door.kind === 'enter-house' ? Math.min(1, this.door.t / 0.36) : 0;
    this.drawDoorOpen(ctx, 98, 134, 40, 36, doorP);
    tag(121, 66, 'Your House', '#ffe3a8');
    // Market stalls (centre)
    const stall = (x, y, c1, c2, label) => {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + 4, y + 58, 84, 10);
      ctx.fillStyle = '#5d4228';
      ctx.fillRect(x + 2, y + 16, 6, 48);
      ctx.fillRect(x + 84, y + 16, 6, 48);
      ctx.fillStyle = '#8f6b40';
      ctx.fillRect(x, y + 40, 92, 24);
      for (let i = 0; i < 6; i += 1) {
        ctx.fillStyle = i % 2 ? c1 : c2;
        ctx.fillRect(x + i * 16 - 2, y, 18, 22);
      }
      ctx.fillStyle = '#d9c7a3';
      ctx.fillRect(x + 64, y + 54, 22, 8);
      tag(x + 46, y - 8, label, '#ffe3a8');
    };
    stall(206, 254, '#c9533e', '#f1e3c4', 'Market');
    stall(310, 254, '#3f7fae', '#f1e3c4', 'Market');
    tag(304, 236, 'Market stalls — vendors later', '#f6e6c2');
    // Fountain
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(236, 402, 44, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d7468';
    ctx.beginPath();
    ctx.ellipse(236, 372, 40, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d86c4';
    ctx.beginPath();
    ctx.ellipse(236, 372, 31, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 4; i += 1) {
      const rr = ((t * 18 + i * 9) % 26) + 4;
      ctx.beginPath();
      ctx.arc(236 - rr, 372 + Math.sin(t * 2 + i) * 4, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#b9b0a0';
    ctx.fillRect(232, 338, 8, 26);
    // Blacksmith (NE)
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(390, 172, 66, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5f5a56';
    ctx.fillRect(334, 70, 112, 100);
    ctx.fillStyle = '#45413d';
    ctx.fillRect(334, 62, 112, 14);
    ctx.fillStyle = '#8a3f2c';
    ctx.fillRect(340, 118, 46, 44);
    const fire = 0.7 + 0.3 * Math.sin(t * 8);
    ctx.fillStyle = `rgba(255,140,60,${0.5 + 0.3 * fire})`;
    ctx.beginPath();
    ctx.ellipse(363, 144, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7d072';
    ctx.beginPath();
    ctx.ellipse(363, 147, 8, 4 + fire * 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3532';
    ctx.fillRect(398, 136, 28, 10);
    ctx.fillRect(404, 146, 16, 10);
    ctx.strokeStyle = '#17110b';
    ctx.lineWidth = 2;
    ctx.strokeRect(334, 70, 112, 100);
    tag(390, 54, 'Blacksmith', '#ffc98a');
    tag(390, 190, 'Interact: weapon +2 ATK', '#f6e6c2');
    // Depths gate (south)
    ctx.fillStyle = '#26202e';
    ctx.fillRect(176, 566, 128, 74);
    ctx.fillStyle = '#3a3048';
    ctx.fillRect(186, 574, 108, 66);
    const pulse = 0.45 + 0.25 * Math.sin(t * 3);
    const pg = ctx.createRadialGradient(240, 612, 4, 240, 612, 52);
    pg.addColorStop(0, `rgba(190,140,255,${pulse})`);
    pg.addColorStop(1, 'rgba(60,30,110,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(190, 576, 100, 64);
    ctx.fillStyle = '#0b0714';
    ctx.beginPath();
    ctx.moveTo(204, 640);
    ctx.lineTo(204, 598);
    ctx.quadraticCurveTo(240, 570, 276, 598);
    ctx.lineTo(276, 640);
    ctx.closePath();
    ctx.fill();
    tag(240, 558, 'LEGENDS DEPTHS gate', '#e3ccff');
    // Wooden crates
    const crate = (x, y) => {
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(x, y, 42, 42);
      ctx.strokeStyle = '#4d341b';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, 42, 42);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 42, y + 42);
      ctx.moveTo(x + 42, y);
      ctx.lineTo(x, y + 42);
      ctx.stroke();
    };
    crate(44, 552);
    crate(396, 552);
    // Player prompt marker at the door
    if (!this.door) tag(121, 204, 'door', 'rgba(246,236,216,0.7)');
  }

  drawHouse(ctx, t) {
    if (this.bgImg) ctx.drawImage(this.bgImg, 0, 0, HOUSE_W, HOUSE_H);
    else {
      ctx.fillStyle = '#6b4d31';
      ctx.fillRect(0, 0, HOUSE_W, HOUSE_H);
    }
    // Hearth and candle flicker overlays
    const flick = 0.55 + 0.35 * Math.sin(t * 9);
    ctx.fillStyle = `rgba(255,170,80,${0.25 + 0.25 * flick})`;
    ctx.fillRect(322, 112, 28, 14);
    ctx.fillStyle = `rgba(255,225,150,${0.4 + 0.4 * Math.sin(t * 11 + 1)})`;
    ctx.fillRect(172, 104, 4, 8);
    // Interior exit door, 4-frame open
    const doorP = this.door && this.door.kind === 'exit-house' ? Math.min(1, this.door.t / 0.36) : 0;
    if (doorP > 0) {
      ctx.fillStyle = 'rgba(12,8,5,0.9)';
      ctx.fillRect(160, 288, 64, 32 * doorP);
    }
    // Magic chest sprite at tile (8,5)
    if (this.chestImg) {
      const col = this.chestPanel || this.chestOpen ? Math.floor(t * 6) % 4 : Math.floor(t * 3) % 4;
      const row = this.chestPanel || this.chestOpen ? 1 : 0;
      ctx.drawImage(this.chestImg, col * 32, row * 32, 32, 32, 256, 160, 32, 32);
      if (this.nearChest() && !this.chestPanel) {
        ctx.strokeStyle = `rgba(255,224,130,${0.5 + 0.3 * Math.sin(t * 4)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(253, 157, 38, 38);
      }
    }
    // Labels
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,8,6,0.72)';
    ctx.fillRect(222, 194, 100, 13);
    ctx.fillStyle = '#ffe3a8';
    ctx.fillText('MAGIC CHEST', 272, 204);
    if (this.nearHouseDoor() && !this.door) {
      ctx.fillStyle = 'rgba(10,8,6,0.72)';
      ctx.fillRect(162, 270, 60, 13);
      ctx.fillStyle = '#ffe3a8';
      ctx.fillText('EXIT', 192, 280);
    }
  }

  drawPlayer(ctx, t) {
    const p = this.player;
    const sheet = images.heroDown;
    const row = FACE_ROW[p.facing] ?? 0;
    const col = p.moving ? Math.floor(t * 8 + Math.floor(p.x)) % 6 : 0;
    const size = this.scene === 'town' ? 96 : 36;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + size * 0.2, size * 0.3, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    if (sheet) {
      ctx.drawImage(sheet, col * 32, row * 32, 32, 32, p.x - size / 2, p.y - size * 0.7, size, size);
    } else {
      ctx.fillStyle = '#f0cf7a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

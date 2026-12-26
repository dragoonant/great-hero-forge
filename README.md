# Great Hero Forge (英傑大戦 Web Arcade Trainer)

A 1:1 web practice replica of SEGA's **Eiketsu Taisen (英傑大戦)** built for learning real arcade mechanics, card-table muscle memory, and Japanese cabinet terminology on **Desktop, iPhone Duo / Foldables, and Mobile**.

**Playtest Live:** [https://dragoonant.github.io/great-hero-forge/](https://dragoonant.github.io/great-hero-forge/)

---

## Features
- **Authentic 99-Count Arcade Rules (`2.4s/count`):** Gate (`城門` 1.6×) vs. Wall (`城壁`) Castle Sieges scaled by Unit Class, Cost, and Intelligence (`知力`), Melee Clash (`乱戦`), and Castle Deploy (`出城`) / Retreat Heal (`帰城`).
- **All 5 Unit Classes & Actions:** Cavalry Charge (`突撃`), Spearman Aura / Intercept (`迎撃`) / Thrust (`槍撃`), Swordsman AoE Slash (`斬撃`), Archer Run-and-Shoot (`走射`), and Matchlock 3-Round Volley (`射撃`) + Reload & Charge Cancel.
- **36 Warlords & 9.0-Cost Deckbuilder:** 6 Factions (`蒼 / 緋 / 碧 / 玄 / 紫 / 琥`) with authentic 12 / 9 / 6 Max Morale scaling, 7 Traits (`伏兵 / 防柵 / 昂揚 / 復活 / 気合 / 忍 / 先陣`), 4 Styles (`流派` Tiers 1–3), and 6 Battle Arts (`戦器`).
- **4-Tier Tactical AI + 6-Drill Arcade Dojo:** Progressive interactive tutorials and `Novice / Ashigaru / Samurai / Warlord` AI opponents with optional Live Arcade Coach.
- **Desktop, iPhone Duo & Mobile Multi-Touch:** Drag multiple cards simultaneously on the Virtual Flat Reader, use adaptive Dual-Screen Split Mode (`Auto / Vertical / Horizontal`), or Add to Home Screen as a fullscreen PWA.

## Controls
- **Move Cards:** Drag cards on the Virtual Flat Reader (or directly on the battlefield). Multi-finger drag supported on touch devices!
- **Group Push:** Right-drag a box on the Flat Reader, press `A`, or toggle `全軍 / GROUP`.
- **Class Actions (`槍撃 / 斬撃 / 射撃`):** Flick/swirl cards, Right-Click/double-tap a card, press `W`/`S`/`D`, or tap `⚡技`.
- **4 Cabinet Buttons:** `Space` / `Q` = 🔴 計略 (Stratagem), `E` = 🟢 計略ロック (Lock), `R` = 🟣 流派 (Style), `F` = 🔵 戦器 (Battle Art).

## Local Development
```bash
npm install
npm run dev      # Start dev server (exposed on LAN via --host)
npm test         # Run Vitest engine test suite
npm run build    # Type-check and build production bundle
```

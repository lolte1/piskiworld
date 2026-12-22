# PiskiWorld

Мультиплеерная игра про колонии на далёкой планете: 6–8 игроков, партия на час. Node 22 + ws, без сборки.

- Локально: `start.bat` (или `npm i && PORT=3001 npm start`), затем http://localhost:3001
- VPS: `curl -fsSL https://raw.githubusercontent.com/lolte1/piskiworld/main/deploy/install.sh | bash`
- Тесты движка: `node test/sim.mjs && node test/combat.mjs && node test/fixes.mjs`

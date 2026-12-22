# PiskiWorld

Мультиплеерная игра про колонии на далёкой планете: 6–8 игроков, партия на час. Node 22 + ws, без сборки.

- Локально: `start.bat` (или `npm i && PORT=3001 npm start`), затем http://localhost:3001
- VPS: `curl -fsSL https://raw.githubusercontent.com/lolte1/piskiworld/main/deploy/install.sh | bash`
- Тесты движка: `for t in sim combat fixes stage3 items stage4 climate; do node test/$t.mjs; done`

Для проверок сервер понимает переменные: `MATCH_SECONDS` (длина партии), `START_TIME` (секунды от начала), `TEST_RAID=1` (сразу набег).

Звуки и музыка: `python3 tools/make_sounds.py` (нужны numpy, scipy, ffmpeg) пересоздаёт public/sfx.

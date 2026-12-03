import fs from 'node:fs';
const appPath = 'src/App.tsx';
let app = fs.readFileSync(appPath, 'utf8');
app = app.replace('maxLength={120} value={scene.lineZh}', 'maxLength={100} value={scene.lineZh}').replace('{scene.lineZh.length}/120', '{scene.lineZh.length}/100').replace('max="15" step="0.5"', 'max="20" step="0.5"');
fs.writeFileSync(appPath, app);
const shotPath = 'src/components/ShotCoach.tsx';
let shot = fs.readFileSync(shotPath, 'utf8');
shot = shot.replace('<main className="shot-coach">', '<section className="shot-coach" aria-label="商品拍攝教練">').replace('</main>;', '</section>;');
fs.writeFileSync(shotPath, shot);

// Zips the installer as dist/PPR-Live-Setup-<version>.zip (browsers block bare .exe downloads).
// Uses the 7zip-bin package, so it works on Windows, macOS and Linux.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { path7za } = require('7zip-bin');

const { version } = require('../package.json');
const dist = path.join(__dirname, '..', 'dist');
const exe = path.join(dist, 'PPR-Live-Setup.exe');
const zip = path.join(dist, `PPR-Live-Setup-${version}.zip`);

if (!fs.existsSync(exe)) { console.error('Installer not found: ' + exe); process.exit(1); }
if (fs.existsSync(zip)) fs.unlinkSync(zip);
try { fs.chmodSync(path7za, 0o755); } catch { /* not needed on Windows */ }
execFileSync(path7za, ['a', '-tzip', '-mx=9', zip, exe], { stdio: 'ignore' });
console.log('Created ' + path.relative(process.cwd(), zip));

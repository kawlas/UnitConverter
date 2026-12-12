// Infrastructure check gate: enforces Sprint 3 P0 cleanup invariants.
import { existsSync } from 'fs';
import { execSync } from 'child_process';

const ROOT = process.cwd();
let failures = 0;

function check(name, condition, message) {
  if (!condition) {
    console.error(`FAIL: ${name} — ${message}`);
    failures++;
  } else {
    console.log(`OK: ${name}`);
  }
}

try {
  check('No .netlify/netlify.toml', !existsSync(`${ROOT}/.netlify/netlify.toml`), 'machine path present');
  check('No src/lib/enhanced-conversion-data.ts', !existsSync(`${ROOT}/src/lib/enhanced-conversion-data.ts`), 'dead duplicate still present');
  check('No src/lib/calculator.ts', !existsSync(`${ROOT}/src/lib/calculator.ts`), 'dead calculator still present');
  check('Root netlify.toml exists', existsSync(`${ROOT}/netlify.toml`), 'root netlify.toml missing');

  const e2eOut = execSync('npx playwright test --list', { cwd: ROOT }).toString();
  const m = e2eOut.match(/Total:\s*(\d+)\s*tests/);
  const e2e = m ? parseInt(m[1], 10) : -1;
  check(`E2E count >=119 (actual ${e2e})`, e2e >= 119, 'E2E below baseline');

  const unitOut = execSync('npm test -- --run', { cwd: ROOT }).toString();
  const u = unitOut.match(/Tests\s+(\d+)\s+passed/);
  const unit = u ? parseInt(u[1], 10) : -1;
  check(`Unit count >=208 (actual ${unit})`, unit >= 208, 'unit below baseline');
} catch (err) {
  console.error(`FAIL: infrastructure check threw: ${err.message}`);
  failures++;
}

if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log('All infrastructure checks passed');

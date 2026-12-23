// Copy the built custom components to admin/custom (loaded by admin/jsonConfig.json)
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const target = '../admin/custom';
if (existsSync(target)) {
    rmSync(target, { recursive: true });
}
mkdirSync(`${target}/i18n`, { recursive: true });
cpSync('build/customComponents.js', `${target}/customComponents.js`);
// Admin >= 8.3 reads the manifest next to the entry to check the GUI API generation
// The order of the shared modules changes between builds, sort them so that the same sources give the same file
const manifest = JSON.parse(readFileSync('build/mf-manifest.json', 'utf8'));
manifest.shared?.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
writeFileSync(`${target}/mf-manifest.json`, JSON.stringify(manifest));
if (existsSync('build/assets')) {
    cpSync('build/assets', `${target}/assets`, { recursive: true });
}
cpSync('src/i18n', `${target}/i18n`, { recursive: true });
// Languages without own translation fall back to English until they are translated
for (const lang of ['es', 'fr', 'it', 'nl', 'pl', 'pt', 'ru', 'uk', 'zh-cn']) {
    if (!existsSync(`src/i18n/${lang}.json`)) {
        cpSync('src/i18n/en.json', `${target}/i18n/${lang}.json`);
    }
}
console.log(`Copied custom components to ${target}`);

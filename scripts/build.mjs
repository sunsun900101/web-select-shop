import { readFile, writeFile, mkdir, copyFile, cp, readdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import * as sass from 'sass';
import { renderNavbar } from './render-navbar.mjs';

const site = JSON.parse(await readFile('site.config.json', 'utf8'));
const configured = process.env.SITE_URL ?? site.url;
let base;
if (configured) {
    base = new URL(configured);
    if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) throw new Error('SITE_URL must be an HTTPS site root, without credentials/query/hash');
    if (!base.pathname.endsWith('/')) base.pathname += '/';
}
if (process.env.NODE_ENV === 'production' && !base) throw new Error('Production build requires the confirmed SITE_URL');
const assets = {
    'node_modules/bootstrap/dist/js/bootstrap.bundle.min.js': 'bootstrap.bundle.min.js',
    'node_modules/@supabase/supabase-js/dist/umd/supabase.js': 'supabase.js',
    'node_modules/swiper/swiper-bundle.min.js': 'swiper-bundle.min.js',
    'node_modules/swiper/swiper-bundle.min.css': 'swiper-bundle.min.css',
    'node_modules/bootstrap-icons/font/bootstrap-icons.min.css': 'bootstrap-icons.min.css'
};
await mkdir('vendor/fonts', { recursive: true });
for (const [source, target] of Object.entries(assets)) await copyFile(source, `vendor/${target}`);
await cp('node_modules/bootstrap-icons/font/fonts', 'vendor/fonts', { recursive: true });
for (const [pkg, file] of [['bootstrap','LICENSE'],['@supabase/supabase-js','LICENSE'],['swiper','LICENSE'],['bootstrap-icons','LICENSE']]) {
    await copyFile(`node_modules/${pkg}/${file}`, `vendor/${pkg.replaceAll('/','-')}-LICENSE`);
}
const css = sass.compile('sass/all.scss', { style: 'expanded', quietDeps: true, silenceDeprecations: ['import','global-builtin','color-functions','if-function'] });
await writeFile('css/all.css', css.css + '\n');
// Only this script owns dist. Source files remain editable at the repository root.
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const folder of ['css','js','images','components','vendor']) await cp(folder, `dist/${folder}`, { recursive: true, filter: source => !source.split('/').some(s => s.startsWith('._')) && !source.endsWith('.map') });
const pages = (await readdir('.')).filter(file => file.endsWith('.html') && !file.startsWith('.'));
const navbar = await readFile('components/navbar.html', 'utf8');
const hashes = new Set();
const publicPages = [];
for (const file of pages) {
    let html = (await readFile(file, 'utf8')).replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/g, '');
    // Navigation must be present before JavaScript or component fetches finish.
    html = renderNavbar(html, navbar, file);
    if (base) html = html.replace(/(<link rel="canonical" href=")[^"]+("\s*>)/, `$1${new URL(file, base).href}$2`);
    html = html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (_, text) => {
        hashes.add(`'sha256-${createHash('sha256').update(text).digest('base64')}'`);
        const data = JSON.parse(text);
        if (base) {
            data.url = new URL(file, base).href;
            if (data.image) data.image = new URL('images/' + data.image.split('/').pop(), base).href;
        }
        const json = JSON.stringify(data);
        hashes.add(`'sha256-${createHash('sha256').update(json).digest('base64')}'`);
        return `<script type="application/ld+json">${json}</script>`;
    });
    if (!html.includes('content="noindex, nofollow"')) publicPages.push(file);
    await writeFile(`dist/${file}`, html);
}
const policy = [
    "default-src 'self'", `script-src 'self' ${[...hashes].join(' ')}`,
    "script-src-attr 'none'", "style-src 'self' https://fonts.googleapis.com",
    "style-src-attr 'unsafe-inline'", "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https://*.googleusercontent.com", "connect-src 'self' https://ivwqvzoecizgkftdqpor.supabase.co",
    "frame-src https://script.google.com https://*.googleusercontent.com", "form-action 'self' https://script.google.com https://*.googleusercontent.com",
    "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", 'upgrade-insecure-requests'
].join('; ');
const headers = `/*\n  Content-Security-Policy: ${policy}\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()\n  Strict-Transport-Security: max-age=31536000\n  Cache-Control: no-cache\n${base?.pathname || '/'}member.html\n  Cache-Control: no-store\n${base?.pathname || '/'}checkout.html\n  Cache-Control: no-store\n`;
await writeFile('dist/_headers', headers);
// GitHub Pages cannot set custom HTTP headers: a meta policy provides supported directives only.
const metaPolicy = policy.split('; ').filter(rule => !rule.startsWith('frame-ancestors')).join('; ');
for (const file of pages) {
    const html = await readFile(`dist/${file}`, 'utf8');
    await writeFile(`dist/${file}`, html.replace('<meta charset="UTF-8">', `<meta charset="UTF-8">\n    <meta http-equiv="Content-Security-Policy" content="${metaPolicy}">`));
}
const robots = 'User-agent: *\nAllow: /\n' + (base ? `Sitemap: ${new URL('sitemap.xml', base).href}\n` : '# Configure SITE_URL to generate the production sitemap.\n');
await writeFile('dist/robots.txt', robots);
if (base) {
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + publicPages.map(file => `  <url><loc>${new URL(file, base).href.replaceAll('&','&amp;')}</loc></url>`).join('\n') + '\n</urlset>\n';
    await writeFile('dist/sitemap.xml', xml);
}
console.log(`Built ${pages.length} pages. ${base ? 'Canonical URLs and sitemap generated.' : 'Development build: set SITE_URL before publishing.'}`);

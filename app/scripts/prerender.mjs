// Prerender each public route into static HTML using headless Chrome.
// Run automatically after `vite build` via the postbuild npm script.
//
// On Vercel: uses puppeteer-core + @sparticuz/chromium (a Chromium build
// bundled for serverless environments — no external system libs needed).
// Locally: uses the full puppeteer package with its bundled Chrome
// (cached at app/.puppeteer-cache per puppeteer.config.cjs).
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

async function getBrowser() {
  if (process.env.VERCEL) {
    const [{ default: chromium }, { default: puppeteerCore }] = await Promise.all([
      import('@sparticuz/chromium'),
      import('puppeteer-core'),
    ]);
    return puppeteerCore.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(),
      headless: true,
    });
  }
  const { default: puppeteer } = await import('puppeteer');
  return puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = join(__dirname, '..', 'dist');
const PORT = 4173;

// Keep in sync with sitemap.xml and the route table in App.tsx
const routes = [
  '/',
  '/service/in-store-radio',
  '/service/digital-signage',
  '/service/av-hardware',
  '/sample-player',
  '/industries',
  '/games',
  '/blog',
  '/contact',
  '/privacy-policy',
];
const bundledBlogRoutes = [
  '/blog/the-science-behind-music-and-retail',
  '/blog/from-boring-to-astounding',
  '/blog/how-in-store-radio-adds-value',
  '/blog/the-magic-of-digital-signage',
];

// Include all currently published CMS posts in the prerender and sitemap output.
// A Sanity webhook should trigger a Vercel deployment when posts are published.
const sanityProjectId = process.env.VITE_SANITY_PROJECT_ID || 'oudkj47x';
const sanityDataset = process.env.VITE_SANITY_DATASET || 'production';
let cmsPosts = [];
const wordpressApi = process.env.VITE_WORDPRESS_API_URL?.replace(/\/$/, '');
if (wordpressApi) {
  const requestPage = async (page) => {
    const response = await fetch(
      `${wordpressApi}/posts?status=publish&per_page=100&page=${page}&_fields=slug,date,modified,status`,
      { signal: AbortSignal.timeout(15000) },
    );
    if (!response.ok) throw new Error(`WordPress posts request failed (${response.status})`);
    const posts = await response.json();
    if (!Array.isArray(posts)) throw new Error('Invalid WordPress posts response');
    return { posts, pages: Number(response.headers.get('X-WP-TotalPages') || '1') };
  };
  const first = await requestPage(1);
  const remaining = await Promise.all(Array.from({ length: Math.max(0, first.pages - 1) },
    (_, index) => requestPage(index + 2)));
  cmsPosts = [first, ...remaining].flatMap(result => result.posts)
    .filter(post => post.status === 'publish' && /^[a-z0-9-]+$/.test(post.slug))
    .map(post => ({ slug: post.slug, publishedAt: post.date, _updatedAt: post.modified }));
  routes.push(...cmsPosts.map(post => `/blog/${post.slug}`));
  console.log(`[prerender] found ${cmsPosts.length} published WordPress posts`);
} else try {
  const query = encodeURIComponent('*[_type == "blogPost" && defined(slug.current)]{"slug": slug.current, publishedAt, _updatedAt}');
  const endpoint = `https://${sanityProjectId}.api.sanity.io/v2025-01-01/data/query/${sanityDataset}?perspective=published&query=${query}`;
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Sanity returned ${response.status}`);
  const payload = await response.json();
  if (!Array.isArray(payload.result)) throw new Error('Sanity returned an invalid post list');
  cmsPosts = payload.result;
  for (const post of cmsPosts) {
    if (post.slug) routes.push(`/blog/${post.slug}`);
  }
  console.log(`[prerender] found ${cmsPosts.length} published Sanity posts`);
} catch (error) {
  if (process.env.VERCEL) throw error;
  routes.push(...bundledBlogRoutes);
  console.warn(`[prerender] could not read Sanity posts; using bundled routes (${error.message})`);
}
const uniqueRoutes = [...new Set(routes)];

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
};

// Serve dist/ locally so Puppeteer can hit a real URL.
// Cache the original SPA shell in memory so it can't be poisoned when we
// write prerendered HTML back to disk during the run.
const spaShell = await readFile(join(DIST, 'index.html'));

const server = createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const ext = extname(urlPath);
  // No extension = SPA route → always serve the in-memory shell.
  if (!ext) {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(spaShell);
    return;
  }
  // Known asset extension → serve from disk with proper MIME.
  try {
    const content = await readFile(join(DIST, urlPath));
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not Found');
  }
});

await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
console.log(`[prerender] static server on http://127.0.0.1:${PORT}`);

const browser = await getBrowser();

let ok = 0;
let failed = 0;

for (const route of uniqueRoutes) {
  const url = `http://127.0.0.1:${PORT}${route}`;
  process.stdout.write(`[prerender] ${route.padEnd(50)} `);
  const page = await browser.newPage();

  // Surface page errors + console messages so we can debug timeouts.
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(
      () => {
        const root = document.getElementById('root');
        return !!root && root.children.length > 0 && root.textContent && root.textContent.length > 50;
      },
      { timeout: 25000 }
    );
    await page.waitForFunction(
      (routePath) => document.documentElement.dataset.sanitySeoReadyPath === routePath,
      { timeout: 10000 },
      route
    );
    if (wordpressApi && route === '/blog') {
      await page.waitForSelector('[data-blog-ready="true"]');
    }
    // Small settle for GSAP, intersection observers, etc.
    await new Promise((r) => setTimeout(r, 1500));

    await page.evaluate(() => { document.documentElement.dataset.prerenderedSeo = 'true'; });
    const html = await page.content();
    const outputPath = route === '/'
      ? join(DIST, 'index.html')
      : join(DIST, route.slice(1), 'index.html');
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, html, 'utf8');
    console.log('ok');
    ok++;
  } catch (err) {
    console.log(`FAILED: ${err.message}`);
    if (errors.length) console.log(`  page errors: ${errors.slice(0, 3).join(' | ')}`);
    failed++;
  } finally {
    await page.close();
  }
}

await browser.close();
server.close();

// Keep the generated sitemap in sync with all post routes included in this build.
const cmsDateBySlug = new Map(cmsPosts.map((post) => {
  const dates = [post._updatedAt, post.publishedAt]
    .filter((date) => typeof date === 'string' && Number.isFinite(Date.parse(date)))
    .map((date) => new Date(date).toISOString().slice(0, 10));
  return [post.slug, dates.sort().at(-1)];
}));
const sitemapEntries = uniqueRoutes.map((route) => {
  const isBlogPost = route.startsWith('/blog/') && route !== '/blog';
  const slug = isBlogPost ? route.slice('/blog/'.length) : '';
  const lastmod = cmsDateBySlug.get(slug);
  const lastmodTag = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : '';
  const priority = route === '/' ? '1.0' : route === '/blog' ? '0.8' : isBlogPost ? '0.6' : '0.7';
  const changefreq = route === '/' || route === '/blog' ? 'weekly' : isBlogPost ? 'monthly' : 'monthly';
  return `  <url>\n    <loc>https://www.moojic.com${route}</loc>${lastmodTag}\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
}).join('\n');
await writeFile(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries}\n</urlset>\n`, 'utf8');
console.log(`[prerender] complete — ${ok} ok, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);

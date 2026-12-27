import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root));
const manifest = JSON.parse(await read('src/imageManifest.json'));

test('responsive alternatives remain complete, proportional and content-addressed', async () => {
  for (const [source, item] of Object.entries(manifest)) {
    assert.equal((await read(`public${source}`)).length, item.originalBytes, source);
    for (const [format, list] of [['webp', item.variants], ['avif', item.avifVariants || []]]) {
      assert.ok(format === 'avif' || list.length >= 1);
      let priorWidth = 0;
      for (const variant of list) {
        assert.ok(variant.width > priorWidth && variant.width <= item.width, variant.src);
        priorWidth = variant.width;
        assert.ok(Math.abs(variant.height - item.height * variant.width / item.width) <= 1, variant.src);
        assert.match(variant.src, new RegExp(`^/images/optimized/[^/]+-[a-f0-9]{12}-${variant.width}\\.${format}$`));
        const bytes = await read(`public${variant.src}`);
        assert.equal(bytes.length, variant.bytes, variant.src);
        if (format === 'avif') {
          assert.equal(bytes.toString('ascii', 4, 8), 'ftyp');
          assert.ok(bytes.subarray(8, 32).includes(Buffer.from('avif')), variant.src);
        } else {
          assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
          assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
        }
      }
    }
  }
});

test('public photo formats keep a sharp full-size fallback and efficient logo', () => {
  const logo = manifest['/images/hk-minijungle-logo.png'];
  assert.deepEqual(logo.variants.map(v => v.width), [320, 640]);
  assert.ok(logo.variants.at(-1).bytes < logo.originalBytes / 5);
  for (const [source, item] of Object.entries(manifest)) {
    if (source.includes('logo')) continue;
    assert.ok(item.avifVariants?.length, source);
    assert.equal(item.avifVariants.at(-1).width, Math.min(2048, item.width));
    assert.equal(item.variants.at(-1).width, Math.min(2048, item.width));
  }
});

test('gallery SSR does not eagerly attach offscreen URLs and retains no-JS pictures', async () => {
  const html = (await read('dist/client/en/solutions/index.html')).toString();
  const deferred = [...html.matchAll(/<figure[^>]*class="image-frame[^>]*>([\s\S]*?)<\/figure>/g)]
    .map(m => m[1]).filter(body => body.includes('data-deferred-source="true"'));
  assert.ok(deferred.length >= 28);
  for (const body of deferred) {
    const [live, fallback] = body.split('<noscript>');
    assert.doesNotMatch(live, /(?:src|srcSet)="\/images\//);
    assert.match(fallback, /type="image\/avif"/);
    assert.match(fallback, /type="image\/webp"/);
    assert.match(fallback, /<img[^>]+src="\/images\//);
    assert.match(fallback, /display: none !important/);
  }
  assert.match(html, /fetchPriority="high"/);
});

test('hashed photo formats share the same long-lived cache policy', async () => {
  const config = JSON.parse(await read('vercel.json'));
  for (const ext of ['webp', 'avif']) {
    const rule = config.headers.find(rule => rule.source.startsWith('/images/optimized/') && rule.source.includes(`\\.${ext}`));
    assert.ok(rule, ext);
    assert.equal(rule.headers.find(h => h.key === 'Cache-Control')?.value, 'public, max-age=31536000, immutable');
  }
});

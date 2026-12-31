// Runs against dist/ — run `npm run build` first.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = existsSync(DIST) ? walk(DIST) : [];
const html = files.filter((f) => f.endsWith('.html'));
const text = files.filter((f) => /\.(html|js|css|json|xml)$/.test(f));

describe('build output', () => {
  it('has pages', () => { expect(html.length).toBeGreaterThanOrEqual(7); });

  it.each(html.map((f) => [f.replace(DIST, ''), f]))('%s has one h1, title, description and lang', (_n, f) => {
    const s = readFileSync(f, 'utf8');
    expect((s.match(/<h1[\s>]/g) ?? []).length).toBe(1);
    expect(s).toMatch(/<title>[^<]+<\/title>/);
    expect(s).toMatch(/<meta name="description" content="[^"]+"/);
    expect(s).toMatch(/<html lang="en"/);
  });

  it('every img has an alt attribute', () => {
    for (const f of html) {
      const imgs = readFileSync(f, 'utf8').match(/<img\b[^>]*>/g) ?? [];
      for (const tag of imgs) expect(tag, `${f}: ${tag}`).toMatch(/\salt=/);
    }
  });

  it('never ships secrets', () => {
    for (const f of text) {
      const s = readFileSync(f, 'utf8');
      expect(s, f).not.toMatch(/GUESTY_CLIENT_SECRET|client_secret|TURNSTILE_SECRET/);
    }
  });

  it('never shows a street address', () => {
    for (const f of html) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/\b\d{2,5}\s+[A-Z][a-z]+\s+(St|Ave|Rd|Dr|Ln|Way|Blvd|Street|Avenue|Road|Drive)\b/);
    }
  });

  it('publishes a sitemap and robots.txt', () => {
    expect(existsSync(join(DIST, 'sitemap-index.xml'))).toBe(true);
    expect(readFileSync(join(DIST, 'robots.txt'), 'utf8')).toContain('Sitemap: https://premier1rentals.com/sitemap-index.xml');
  });

  it('marks property pages up as vacation rentals', () => {
    const page = html.find((f) => f.includes('palm-diamond'))!;
    expect(readFileSync(page, 'utf8')).toContain('"@type":"VacationRental"');
  });

  it('checkout has the Extras section', () => {
    const f = html.find((x) => x.endsWith('checkout.html'));
    expect(f).toBeTruthy();
    const s = readFileSync(f!, 'utf8');
    expect(s).toContain('data-extras');
    expect(s).toContain('Requests — we’ll confirm and charge separately');
    expect(s).toContain('Added to your total');
  });
});

import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { team } from '../src/config/team';

describe('team', () => {
  it('lists the four team members in Netty’s order', () => {
    expect(team.map((m) => m.name)).toEqual(['Netty', 'Byron', 'Cici', 'Pam']);
  });
  it('gives every member a title and a description', () => {
    for (const m of team) {
      expect(m.title.length).toBeGreaterThan(0);
      expect(m.bio.length).toBeGreaterThan(40);
    }
  });
  it('only points photos at files under /team/', () => {
    for (const m of team) if (m.photo) expect(m.photo).toMatch(/^\/team\/.+\.(webp|jpg)$/);
  });
  it('has headshots for all four members, and each file exists', () => {
    const withPhoto = team.filter((m) => m.photo).map((m) => m.name);
    expect(withPhoto).toEqual(['Netty', 'Byron', 'Cici', 'Pam']);
    for (const m of team) if (m.photo) expect(existsSync(`public${m.photo}`)).toBe(true);
  });
});

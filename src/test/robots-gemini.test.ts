import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Minimal robots.txt reader: groups of consecutive User-agent lines share the rules that follow.
function rulesFor(agent: string): string[] {
  const lines = readFileSync(resolve(__dirname, '../../public/robots.txt'), 'utf8').split('\n').map(l => l.trim());
  const out: string[] = [];
  let agents: string[] = [];
  let inRules = false;
  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    const [key, ...rest] = line.split(':');
    const value = rest.join(':').trim();
    if (key!.toLowerCase() === 'user-agent') {
      if (inRules) { agents = []; inRules = false; }
      agents.push(value.toLowerCase());
    } else if (key!.toLowerCase() === 'allow' || key!.toLowerCase() === 'disallow') {
      inRules = true;
      if (agents.includes(agent.toLowerCase())) out.push(`${key!.toLowerCase()} ${value}`);
    }
  }
  return out;
}

describe('robots.txt AI rules', () => {
  it('lets Gemini (Google-Extended) read public pages but not the API', () => {
    expect(rulesFor('Google-Extended')).toEqual(['allow /', 'disallow /api/']);
  });
  it.each(['GPTBot', 'ClaudeBot', 'Applebot-Extended', 'PerplexityBot', 'CCBot', 'Meta-ExternalAgent'])(
    'keeps %s blocked everywhere',
    agent => { expect(rulesFor(agent)).toEqual(['disallow /']); },
  );
});

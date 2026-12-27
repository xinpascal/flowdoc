import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { getFlowdocSkillDirectory, installFlowdocSkill, listFlowdocSkillFiles, readFlowdocSkill } from '../src/skill.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-skill-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('flowdoc agent skill', () => {
  it('ships valid skill instructions and reference files', () => {
    const skill = readFlowdocSkill();
    expect(skill).toMatch(/^---\nname: flowdoc\ndescription: .+\n---\n/);
    expect(skill).toContain('flowdoc report report.md');
    expect(skill).toContain('flowdoc check report.md --json');
    expect(skill).toContain('references/report-blocks.md');
    const files = listFlowdocSkillFiles();
    expect(files).toEqual(['SKILL.md', 'references/report-blocks.md', 'references/tools-and-review.md']);
    expect(readFileSync(join(getFlowdocSkillDirectory(), 'references/report-blocks.md'), 'utf8')).toContain(':::metrics');
    expect(readFileSync(join(getFlowdocSkillDirectory(), 'references/tools-and-review.md'), 'utf8')).toContain('`read_review`');
  });

  it('installs the skill into a target directory with overwrite protection', () => {
    const target = join(root, 'skills', 'flowdoc');
    const result = installFlowdocSkill({ dir: target });
    expect(result.target).toBe(target);
    expect(result.files).toEqual(['SKILL.md', 'references/report-blocks.md', 'references/tools-and-review.md']);
    expect(existsSync(join(target, 'SKILL.md'))).toBe(true);
    expect(readFileSync(join(target, 'SKILL.md'), 'utf8')).toBe(readFlowdocSkill());
    expect(() => installFlowdocSkill({ dir: target })).toThrow(/already exists/);
    expect(() => installFlowdocSkill({ dir: target, force: true })).not.toThrow();
  });
});

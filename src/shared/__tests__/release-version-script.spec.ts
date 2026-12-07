import { describe, expect, it } from 'vitest';
import {
  bumpOf,
  generateNotes,
  lastVersion,
  nextVersion,
  parseCommit,
  parseLog,
  setJsonVersion,
} from '../../../scripts/version.mjs';

describe('scripts/version.mjs — versionamento cronológico e notas de release', () => {
  it('interpreta Conventional Commits, ignora breaking changes na fase inicial e calcula versão sequencial', () => {
    // Regra pétrea: feat aumenta minor e zera patch; fix aumenta patch; chore/docs/refactor não alteram versão
    const commits = [
      { hash: '1111111', subject: 'feat(agent-tools): add table.remove_column tool', body: '' },
      { hash: '2222222', subject: 'feat(table-workspace): add header context menu', body: '' },
      { hash: '3333333', subject: 'fix(branding): replace Extract with Rowbot', body: '' },
      { hash: '4444444', subject: 'chore(release): update store assets', body: '' },
      { hash: '5555555', subject: 'fix(agent-tools): sync active table in main', body: '' },
    ];

    expect(nextVersion('0.36.3', commits)).toBe('0.38.2');

    // Commits fora do padrão são ignorados com segurança
    expect(parseCommit({ hash: '9999999', subject: 'wip random commit', body: '' }).valid).toBe(false);
    expect(bumpOf(parseCommit({ hash: '9999999', subject: 'chore: clean', body: '' }))).toBeNull();
  });

  it('seleciona a maior tag semântica vX.Y.Z e gera notas agrupadas por seção em PT-BR', () => {
    expect(lastVersion(['v0.35.0', 'v0.36.2', 'v0.40.0', 'v0.9.1', 'outra-tag'])).toBe('0.40.0');
    expect(lastVersion([])).toBeNull();

    const rawLog = [
      'aaaa1111\x1fparent1\x1ffeat(editor): adiciona editor de fórmulas\x1f\x1e',
      'bbbb2222\x1fparent2\x1ffix(main): corrige tabela ativa\x1f\x1e',
      'cccc3333\x1fparent3\x1fchore(release): adiciona tiles AppX\x1f\x1e',
    ].join('\n');

    const parsedLog = parseLog(rawLog);
    expect(parsedLog).toHaveLength(3);

    const notes = generateNotes(parsedLog, '0.41.1', '2026-12-07');
    expect(notes).toContain('## v0.41.1 (2026-12-07)');
    expect(notes).toContain('### Novidades');
    expect(notes).toContain('- **editor:** adiciona editor de fórmulas (aaaa111)');
    expect(notes).toContain('### Correções');
    expect(notes).toContain('- **main:** corrige tabela ativa (bbbb222)');
    expect(notes).toContain('### Manutenção');
    expect(notes).toContain('- **release:** adiciona tiles AppX (cccc333)');
  });

  it('atualiza o campo version em JSON preservando formatação de 2 espaços', () => {
    const updated = setJsonVersion('{\n  "name": "rowbot",\n  "version": "0.40.0"\n}\n', '0.41.0');
    expect(JSON.parse(updated)).toEqual({ name: 'rowbot', version: '0.41.0' });
    expect(updated.endsWith('\n')).toBe(true);
  });
});

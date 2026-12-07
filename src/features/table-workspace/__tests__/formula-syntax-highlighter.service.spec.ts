import { describe, expect, it } from 'vitest';
import { highlightFormulaSyntax } from '../domain/formula-syntax-highlighter.service';

describe('formula-syntax-highlighter.service', () => {
  it('highlights keywords, helpers, strings, numbers and escapes raw HTML safely', () => {
    const html = highlightFormulaSyntax('num(row["Idade"]) >= 21 ? "<b>Adulto</b>" : "Jovem"');

    // Garante escapamento seguro contra XSS
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;b&gt;Adulto&lt;/b&gt;');

    // Garante tokens coloridos para helpers, números, strings e operadores
    expect(html).toContain('class="tok-helper">num</span>');
    expect(html).toContain('class="tok-helper">row</span>');
    expect(html).toContain('class="tok-number">21</span>');
    expect(html).toContain('class="tok-string">"Idade"</span>');
  });
});

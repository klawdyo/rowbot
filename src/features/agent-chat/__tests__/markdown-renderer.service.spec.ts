// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { renderChatMarkdown } from '../domain/markdown-renderer.service';

describe('renderChatMarkdown', () => {
  it('converts bold, inline code, lists and line breaks into HTML', () => {
    const input =
      'O aluno com a menor frequência é **Richard Kayky da Silva Bezerra** (matrícula `20231053050003`), com **72,98%**.\n- Item 1\n- Item 2';

    const html = renderChatMarkdown(input);

    expect(html).toContain('<strong>Richard Kayky da Silva Bezerra</strong>');
    expect(html).toContain('<code>20231053050003</code>');
    expect(html).toContain('<strong>72,98%</strong>');
    expect(html).toContain('<ul>');
    expect(html).toContain('<li>Item 1</li>');
    expect(html).not.toContain('**');
  });

  it('sanitizes dangerous script tags, event handlers and javascript URLs', () => {
    const malicious =
      'Texto seguro <script>alert(1)</script><img src="x" onerror="alert(2)"> [link](javascript:alert(3))';

    const html = renderChatMarkdown(malicious);

    expect(html).toContain('Texto seguro');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('&lt;script&gt;');
  });

  it('returns empty string for empty or whitespace-only input', () => {
    expect(renderChatMarkdown('')).toBe('');
    expect(renderChatMarkdown('   \n  ')).toBe('');
  });
});

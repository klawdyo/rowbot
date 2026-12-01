import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ExecuteAgentToolUseCase } from '../../agent-tools/application/execute-agent-tool.use-case';
import { ToolRegistryService } from '../../agent-tools/application/tool-registry.service';
import { HomeDirectoryPermissionAdapter } from '../../permissions/adapters/home-directory-permission.adapter';
import { PermissionPolicyService } from '../../permissions/application/permission-policy.service';
import {
  FetchWebSearchAdapter,
  parseDuckDuckGoHtmlResults,
  stripHtmlToReadableText,
} from '../adapters/fetch-web-search.adapter';
import { registerWebTools } from '../tools/web.tools';

describe('Web Search & Fetch Tools (T16)', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('strips scripts/tags cleanly, parses search HTML, blocks non-HTTP schemes and gates via coarse permissions', async () => {
    // 1. Valida sanitização de HTML e extração de resultados DuckDuckGo
    const sampleHtml = `
      <html><head><title>Portal IFRN</title><script>alert(1)</script></head>
      <body>
        <a class="result__a" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fportal.ifrn.edu.br">IFRN Oficial</a>
        <a class="result__snippet">Instituto Federal do Rio Grande do Norte &amp; Campus Natal</a>
      </body></html>
    `;
    expect(stripHtmlToReadableText(sampleHtml)).not.toContain('alert(1)');
    const parsedResults = parseDuckDuckGoHtmlResults(sampleHtml, 5);
    expect(parsedResults).toHaveLength(1);
    expect(parsedResults[0].url).toBe('https://portal.ifrn.edu.br');
    expect(parsedResults[0].snippet).toContain('& Campus Natal');

    // 2. Injeta fetch dublê para validar web.search e web.fetch com permissão crua
    const mockFetch = (async () =>
      new Response(sampleHtml, { status: 200, headers: { 'Content-Type': 'text/html' } })) as unknown as typeof fetch;

    const webAdapter = new FetchWebSearchAdapter(mockFetch);
    await expect(webAdapter.fetchPage('file:///C:/Windows/win.ini')).rejects.toThrow(/Protocolo não permitido/i);

    const tempHome = await mkdtemp(path.join(os.tmpdir(), 'extract-t16-'));
    tempDirs.push(tempHome);

    const policy = new PermissionPolicyService(new HomeDirectoryPermissionAdapter(tempHome));
    const registry = new ToolRegistryService();
    registerWebTools(registry, { webSearch: webAdapter });
    const executor = new ExecuteAgentToolUseCase(registry, policy);

    // Exige permissão web.search antes de acessar a internet
    const blocked = await executor.execute('web.search', { query: 'dominio ifrn' });
    expect(blocked.status).toBe('permission-required');
    expect(blocked.permissionRequest?.permissionKeys).toEqual(['web.search']);

    // Após aprovação na máquina, retorna resultados limpos
    await policy.grantPermissions(['web.search', 'web.fetch'], 'machine');
    const searchRes = await executor.execute<Array<{ url: string }>>('web.search', { query: 'dominio ifrn' });
    expect(searchRes.ok).toBe(true);
    expect(searchRes.data?.[0]?.url).toBe('https://portal.ifrn.edu.br');

    const fetchRes = await executor.execute<{ title: string; contentText: string }>('web.fetch', {
      url: 'https://portal.ifrn.edu.br',
    });
    expect(fetchRes.ok).toBe(true);
    expect(fetchRes.data?.title).toBe('Portal IFRN');
    expect(fetchRes.data?.contentText).toContain('IFRN Oficial');
  });

  it('blocks SSRF targets, blocks PII in search queries, and handles HTTP/offline errors', async () => {
    const mockOkFetch = (async () =>
      new Response('<html><body></body></html>', { status: 200 })) as unknown as typeof fetch;
    const adapter = new FetchWebSearchAdapter(mockOkFetch);

    // 1. Proteção SSRF contra localhost, rede privada e metadados cloud
    await expect(adapter.fetchPage('http://localhost:8080/admin')).rejects.toThrow(/SSRF|privado|local/i);
    await expect(adapter.fetchPage('http://127.0.0.1:3000')).rejects.toThrow(/SSRF|privado|local/i);
    await expect(adapter.fetchPage('http://169.254.169.254/latest/meta-data')).rejects.toThrow(/SSRF|privado|local/i);
    await expect(adapter.fetchPage('http://192.168.1.10/config')).rejects.toThrow(/SSRF|privado|local/i);

    // 2. Bloqueio de PII (CPF, e-mail, telefone) em web.search
    await expect(adapter.search('consultar cpf 52998224725')).rejects.toThrow(/dados pessoais|PII/i);
    await expect(adapter.search('quem e ana@ifrn.edu.br')).rejects.toThrow(/dados pessoais|PII/i);

    // 3. Resultados vazios e erros HTTP / offline
    expect(await adapter.search('tabela ddd brasil')).toEqual([]);

    const mockErrorFetch = (async () =>
      new Response('Service Unavailable', { status: 503 })) as unknown as typeof fetch;
    const errorAdapter = new FetchWebSearchAdapter(mockErrorFetch);
    await expect(errorAdapter.search('tabela ddd brasil')).rejects.toThrow(/HTTP 503/);

    const mockOfflineFetch = (async () => {
      throw new Error('fetch failed: ENOTFOUND');
    }) as unknown as typeof fetch;
    const offlineAdapter = new FetchWebSearchAdapter(mockOfflineFetch);
    await expect(offlineAdapter.fetchPage('https://exemplo.org')).rejects.toThrow(/ENOTFOUND/);
  });
});

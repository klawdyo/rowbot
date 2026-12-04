import { countBad } from './report.js';
import { Validator } from './validator.js';
// Mensagem exibida abaixo de um campo reprovado, por tipo
const messages = {
    cpf: 'CPF não confere',
    email: 'E-mail incompleto',
    phone: 'Telefone incompleto',
};
// Liga a tabela de demonstração à validação e aos filtros
function start(validator) {
    // Localiza os elementos usados pela demonstração
    const table = document.querySelector('#table');
    const status = document.querySelector('#status');
    if (!table || !status)
        return;
    const rows = [...table.querySelectorAll('tbody tr')];
    const filters = [...document.querySelectorAll('[data-filter]')];
    let filter = 'all';
    // Lê os campos atuais de uma linha
    const read = (row) => [...row.querySelectorAll('input')].map((input) => ({
        kind: input.dataset.kind,
        value: input.value,
    }));
    // Marca cada campo, atualiza o total e, se pedido, reaplica o filtro
    const render = (refilter) => {
        // Percorre linha por linha
        for (const row of rows) {
            let bad = false;
            // Marca o erro com borda, atributo acessível e texto, nunca só com cor
            for (const input of row.querySelectorAll('input')) {
                const kind = input.dataset.kind;
                const valid = validator.isValid(kind, input.value);
                input.setAttribute('aria-invalid', String(!valid));
                const note = input.nextElementSibling;
                if (note)
                    note.textContent = valid ? '' : messages[kind];
                bad ||= !valid;
            }
            // Marca o estado visual da linha para diferenciar linhas aprovadas e com problema
            row.dataset.rowState = bad ? 'bad' : 'good';
            // Só esconde ou mostra linhas fora da digitação, para o campo não sumir
            if (refilter)
                row.hidden = (filter === 'bad' && !bad) || (filter === 'good' && bad);
        }
        // Resume o resultado da conferência
        const total = countBad(rows.map(read), validator);
        status.dataset.state = total === 0 ? 'ok' : 'warn';
        status.textContent =
            total === 0
                ? 'Todas as linhas passaram.'
                : `${total} de ${rows.length} linhas com problema.`;
    };
    // Revalida enquanto a pessoa digita e refiltra ao sair do campo
    table.addEventListener('input', () => render(false));
    table.addEventListener('change', () => render(true));
    // Troca o filtro ativo ao clicar
    for (const button of filters) {
        button.addEventListener('click', () => {
            filter = button.dataset.filter ?? 'all';
            // Informa a leitores de tela qual botão está ativo
            for (const other of filters)
                other.setAttribute('aria-pressed', String(other === button));
            render(true);
        });
    }
    // Habilita os controles e faz a primeira conferência
    for (const button of filters)
        button.disabled = false;
    render(true);
}
// Habilita o botão de copiar comando de instalação do Antigravity CLI
function setupInstallCopy() {
    const copyBtn = document.querySelector('#copy-agy-btn');
    const cmdEl = document.querySelector('#agy-install-cmd');
    if (!copyBtn || !cmdEl)
        return;
    copyBtn.addEventListener('click', async () => {
        const command = cmdEl.textContent?.trim() ?? '';
        if (!command || !navigator.clipboard)
            return;
        await navigator.clipboard.writeText(command);
        const label = copyBtn.querySelector('span');
        if (label) {
            label.textContent = 'Copiado!';
            setTimeout(() => {
                label.textContent = 'Copiar';
            }, 1800);
        }
    });
}
// Inicia a demonstração com o validador real e o botão de cópia da CLI
start(new Validator());
setupInstallCopy();

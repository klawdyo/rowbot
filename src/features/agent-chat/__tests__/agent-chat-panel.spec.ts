// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { useAgentChatStore } from '../store/use-agent-chat-store';
import AgentChatPanel from '../ui/AgentChatPanel.vue';

describe('AgentChatPanel', () => {
  it('renders assistant and user messages as formatted Markdown instead of raw syntax', () => {
    const pinia = createPinia();
    setActivePinia(pinia);

    const chatStore = useAgentChatStore();
    chatStore.panelExpanded = true;
    chatStore.messages.push(
      {
        id: 'u1',
        role: 'user',
        content: 'Qual aluno tem **menor** frequência?',
        timestamp: '14:20',
      },
      {
        id: 'a1',
        role: 'assistant',
        content:
          'O aluno com a menor frequência é **Richard Kayky da Silva Bezerra** (matrícula `20231053050003`), com **72,98%**.',
        timestamp: '14:21',
      },
    );

    const wrapper = mount(AgentChatPanel, {
      global: {
        plugins: [pinia],
      },
    });

    const userText = wrapper.find('.user-text');
    expect(userText.exists()).toBe(true);
    expect(userText.find('strong').text()).toBe('menor');

    const assistantProse = wrapper.find('.assistant-prose');
    expect(assistantProse.exists()).toBe(true);
    expect(assistantProse.findAll('strong').map((el) => el.text())).toEqual([
      'Richard Kayky da Silva Bezerra',
      '72,98%',
    ]);
    expect(assistantProse.find('code').text()).toBe('20231053050003');
    expect(assistantProse.text()).not.toContain('**');
  });
});

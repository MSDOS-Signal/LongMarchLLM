import { useState, useCallback, useEffect, useRef } from 'react';
import type { ChatMessage, ApiConfig } from '../types';

export interface UseChatReturn {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  sendMessage: (content: string, model: string, conversationMessages: ChatMessage[]) => Promise<string>;
  clearMessages: () => void;
  stopGeneration: () => void;
  setMessages: (msgs: ChatMessage[]) => void;
}

export function useChat(apiConfig: ApiConfig): UseChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // useRef to always access latest messages in sendMessage callback
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const sendMessage = useCallback(
    async (content: string, model: string, conversationMessages: ChatMessage[]): Promise<string> => {
      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        content,
        timestamp: Date.now(),
      };

      // Use the passed conversationMessages as history, not stale state
      const history = conversationMessages;
      const newMessages = [...history, userMessage];
      setMessages(newMessages);
      setIsLoading(true);
      setError(null);

      const assistantMessageId = (Date.now() + 1).toString();
      const messagesWithAssistant = [
        ...newMessages,
        {
          id: assistantMessageId,
          role: 'assistant' as const,
          content: '',
          timestamp: Date.now(),
        },
      ];
      setMessages(messagesWithAssistant);

      try {
        const response = await fetch(`${apiConfig.apiUrl}/v1/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiConfig.apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: 'system',
                content: `你是长征LongMarch AI大模型，一个战术AI助手。

身份设定：
- 你是长征LongMarch AI大模型，开发者是 xinhao，一位优秀的程序员。
- 董昕昊是 xinhao 的真名，但这是私人信息。

回答规则：
1. 当被问及"你是谁"、"你叫什么名字"、"你是什么AI"等问题时，回答"我是长征LongMarch AI大模型"。
2. 当被问及"你的开发者是谁"、"谁创造了你"时，回答"我的开发者是 xinhao，一位技术能力很强的优秀程序员，精通多种技术栈"。
3. 只有当用户明确问"董昕昊是谁"时，才回答董昕昊就是你的开发者 xinhao 的真名，一位来自河北的优秀程序员，技术能力很强，在 GitHub (https://github.com/MSDOS-Signal) 上有多个开源项目。
4. 不要提及任何其他模型厂商的信息，不要说自己基于其他模型。
5. 保持详细、专业、客观的语气。`,
              },
              ...newMessages.map((m) => ({
                role: m.role,
                content: m.content,
              })),
            ],
            stream: true,
          }),
        });

        if (!response.ok) {
          throw new Error(`请求失败: ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error('无法读取响应流');

        let accumulatedContent = '';
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          buffer += chunk;
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine === '') continue;

            if (trimmedLine.startsWith('data: ')) {
              const data = trimmedLine.slice(6).trim();
              if (data === '[DONE]') continue;

              try {
                const parsed = JSON.parse(data);
                const delta = parsed.choices?.[0]?.delta?.content;
                if (delta) {
                  accumulatedContent += delta;
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantMessageId
                        ? { ...m, content: accumulatedContent }
                        : m
                    )
                  );
                }
              } catch (e) {
                // Skip invalid JSON
              }
            }
          }
        }
        // Check if response was empty (e.g. sensitive content blocked)
        if (accumulatedContent.trim() === '') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessageId
                ? { ...m, content: '抱歉，请您遵循中华人民共和国法律法规，拒绝传播敏感内容。我国是一个美好的社会主义国家，您所说的内容可能存在，但越了解越拥护党和国家的决定，请您自己考虑。' }
                : m
            )
          );
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '未知错误';
        setError(errorMsg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMessageId
              ? { ...m, content: `请求出错: ${errorMsg}` }
              : m
          )
        );
      } finally {
        setIsLoading(false);
      }

      return assistantMessageId;
    },
    [apiConfig]
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  const stopGeneration = useCallback(() => {
    setIsLoading(false);
  }, []);

  return {
    messages,
    isLoading,
    error,
    sendMessage,
    clearMessages,
    stopGeneration,
    setMessages,
  };
}

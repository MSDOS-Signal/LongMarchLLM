import { useState, useCallback } from 'react';
import type { Conversation } from '../types';

const STORAGE_KEY = 'longmarch_conversations';

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [activeId, setActiveId] = useState<string | null>(null);

  const saveConversations = useCallback((convs: Conversation[]) => {
    setConversations(convs);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(convs));
    } catch {
      // Storage might be full
    }
  }, []);

  const createConversation = useCallback(() => {
    const newConv: Conversation = {
      id: Date.now().toString(),
      title: '新对话',
      messages: [],
      model: 'glm-4-flash',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const updated = [newConv, ...conversations];
    saveConversations(updated);
    setActiveId(newConv.id);
    return newConv;
  }, [conversations, saveConversations]);

  const deleteConversation = useCallback(
    (id: string) => {
      const updated = conversations.filter((c) => c.id !== id);
      saveConversations(updated);
      if (activeId === id) {
        setActiveId(updated.length > 0 ? updated[0].id : null);
      }
    },
    [conversations, activeId, saveConversations]
  );

  const updateConversation = useCallback(
    (id: string, updates: Partial<Conversation>) => {
      const updated = conversations.map((c) =>
        c.id === id ? { ...c, ...updates, updatedAt: Date.now() } : c
      );
      saveConversations(updated);
    },
    [conversations, saveConversations]
  );

  return {
    conversations,
    activeId,
    setActiveId,
    createConversation,
    deleteConversation,
    updateConversation,
  };
}

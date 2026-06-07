import { useState, useEffect, useCallback } from 'react';
import type { ModelInfo, ApiConfig } from '../types';

export function useModels(apiConfig: ApiConfig) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  const fetchModels = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`${apiConfig.apiUrl}/v1/models`, {
        headers: {
          Authorization: `Bearer ${apiConfig.apiKey}`,
        },
      });
      if (response.ok) {
        const data = await response.json();
        const modelList = data.data || [];
        setModels(modelList);
        if (modelList.length > 0 && !selectedModel) {
          setSelectedModel(modelList[0].id);
        }
      }
    } catch (err) {
      console.error('获取模型列表失败:', err);
    } finally {
      setIsLoading(false);
    }
  }, [apiConfig, selectedModel]);

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  return {
    models,
    selectedModel,
    setSelectedModel,
    isLoading,
    refreshModels: fetchModels,
  };
}

import { useQuery } from '@tanstack/react-query';

export function usePrompt(run, enabled = true) {
  return useQuery({
    queryKey: ['shipmas-prompt', run?.n],
    enabled: Boolean(run) && enabled,
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/shipmas/prompt?run=' + run.n, { cache: 'no-store', signal });
      if (!response.ok) throw new Error('Prompt unavailable');
      const { prompt } = await response.json();
      return prompt;
    },
    staleTime: 60000,
    retry: 1,
    refetchInterval: query => query.state.status === 'error' ? 30000 : false,
  });
}

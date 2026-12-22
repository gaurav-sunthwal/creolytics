import { useQuery, useQueryClient } from "@tanstack/react-query";

// Each fictional record has one practice credit. Consume it once in this
// browser's query cache. This cannot change a real client's balance or access.
export function useExampleCredit(id: string) {
  const client = useQueryClient();
  const queryKey = ["example-credit", id];
  const { data } = useQuery({ queryKey, queryFn: () => 1, staleTime: Infinity, enabled: false, gcTime: Infinity });
  return { unlocked: data === 0, spend: () => client.setQueryData(queryKey, 0) };
}


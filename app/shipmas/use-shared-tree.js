import { useQuery, useQueryClient } from '@tanstack/react-query';
import supabase from '@/utils/supabaseClient';

// The public link to a member's tree: null until they create one, undefined if unknown.
export function useSharedTree(userId) {
  const client = useQueryClient();
  const queryKey = ['shipmas-shared-tree', userId];
  const query = useQuery({
    queryKey,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.from('shipmas_trees').select('share_id, name').maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  async function save(name) {
    const { data, error } = await supabase.from('shipmas_trees')
      .upsert({ name }, { onConflict: 'user_id' }).select('share_id, name').single();
    if (error) throw error;
    client.setQueryData(queryKey, data);
  }

  async function remove() {
    const { error } = await supabase.from('shipmas_trees').delete().eq('user_id', userId);
    if (error) throw error;
    client.setQueryData(queryKey, null);
  }

  return { shared: query.data, save, remove };
}

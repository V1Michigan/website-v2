import { useQuery, useQueryClient } from '@tanstack/react-query';
import supabase from '@/utils/supabaseClient';

const fields = 'run, project_name, description, posted_in_building, project_url, submitted_at';
const empty = [];

export function useSubmissions(userId) {
  const client = useQueryClient();
  const queryKey = ['shipmas', userId];
  const query = useQuery({
    queryKey,
    enabled: !!userId,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.from('shipmas_submissions')
        .select(fields).eq('user_id', userId).order('run');
      if (error) throw error;
      return data;
    },
  });

  async function submit(entry) {
    const { data, error } = await supabase.from('shipmas_submissions')
      .upsert(entry, { onConflict: 'user_id,run' }).select(fields).single();
    if (error) {
      if (error.code === '42501') throw new Error('Check that you’re signed in and this prompt is still open.');
      throw new Error('Could not save your submission. Please try again.');
    }
    await client.cancelQueries({ queryKey });
    client.setQueryData(queryKey, (rows = []) => [...rows.filter(row => row.run !== data.run), data]);
  }

  return {
    entries: query.data ?? empty,
    loading: query.isLoading,
    failed: query.isError,
    retry: query.refetch,
    submit,
  };
}

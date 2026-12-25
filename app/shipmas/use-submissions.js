import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import supabase from '@/utils/supabaseClient';
import { BRANCHES } from './data.js';

const fields = 'run, project_name, description, posted_in_building, project_url, submitted_at';
const empty = [];

// Each entry carries the ornament from its gift, and `opened_at` once it's unwrapped.
export function useSubmissions(userId) {
  const client = useQueryClient();
  const queryKey = ['shipmas', userId];
  const giftsKey = ['shipmas-gifts', userId];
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
  const gifts = useQuery({
    queryKey: giftsKey,
    enabled: !!userId,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('shipmas_claim_gifts');
      // The function doesn't exist until its migration runs. Until then every
      // submission shows the ornament its branch started with, already open.
      if (error?.code === 'PGRST202') {
        return BRANCHES.map(({ ornament }, i) => ({ run: i + 1, ornament, opened_at: true }));
      }
      if (error) throw error;
      return data;
    },
  });

  const entries = useMemo(() => (query.data ?? empty).map((entry) => {
    const gift = gifts.data?.find(({ run }) => run === entry.run);
    return { ...entry, ornament: gift?.ornament, opened_at: gift?.opened_at };
  }), [query.data, gifts.data]);

  // Saves the entry and returns it with its gift, if there's one to open.
  async function submit(values) {
    const { data, error } = await supabase.from('shipmas_submissions')
      .upsert(values, { onConflict: 'user_id,run' }).select(fields).single();
    if (error) {
      if (error.code === '42501') throw new Error('Check that you’re signed in and this prompt is still open.');
      throw new Error('Could not save your submission. Please try again.');
    }
    const gift = (await gifts.refetch()).data?.find(({ run }) => run === data.run);
    await client.cancelQueries({ queryKey });
    client.setQueryData(queryKey, (rows = []) => [...rows.filter(row => row.run !== data.run), data]);
    return gift && !gift.opened_at ? { ...data, ...gift } : null;
  }

  async function openGift(run) {
    await client.cancelQueries({ queryKey: giftsKey });
    client.setQueryData(giftsKey, (rows = []) => rows.map(gift => (
      gift.run === run ? { ...gift, opened_at: new Date().toISOString() } : gift
    )));
    const { error } = await supabase.rpc('shipmas_open_gift', { p_run: run });
    if (error) console.warn('Could not mark the gift as opened', error);
  }

  return {
    entries,
    loading: query.isLoading,
    failed: query.isError,
    retry: query.refetch,
    giftsLoading: gifts.isLoading,
    giftsFailed: gifts.isError,
    retryGifts: gifts.refetch,
    submit,
    openGift,
  };
}

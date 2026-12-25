import { cache } from "react";
import supabase from "@/utils/supabaseClient";

type SharedTree = {
  name: string;
  gifts: { run: number; ornament: string; project_name: string | null }[];
};

// Null when the link never existed or its owner turned it off.
export const getSharedTree = cache(async (id: string): Promise<SharedTree | null> => {
  if (!/^[0-9a-f]{12}$/.test(id)) return null;
  const { data, error } = await supabase.rpc("shipmas_shared_tree", { p_share_id: id });
  if (error) throw error;
  return data;
});

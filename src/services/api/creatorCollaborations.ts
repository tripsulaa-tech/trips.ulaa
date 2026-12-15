import { supabase } from '../supabase';
import type {
  CreatorCollaboration, CreatorCollaborationInput,
  CreatorCollabBrand, CreatorCollabBrandInput,
} from '../../types/types-index';

// =============================================
// Creator Collaboration & Income Tracker
// =============================================
// Admin only (RLS: authenticated). Small, unbounded lists, the same
// pattern as getCreatorRateCalculations; add pagination if they ever grow.

export async function getCreatorCollaborations(): Promise<CreatorCollaboration[]> {
  const { data, error } = await supabase
    .from('creator_collaborations')
    .select('*')
    .order('go_live_date', { ascending: false, nullsFirst: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveCreatorCollaboration(input: CreatorCollaborationInput): Promise<CreatorCollaboration> {
  const { data, error } = await supabase.from('creator_collaborations').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function updateCreatorCollaboration(id: string, input: CreatorCollaborationInput): Promise<CreatorCollaboration> {
  const { data, error } = await supabase
    .from('creator_collaborations')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCreatorCollaboration(id: string): Promise<void> {
  const { error } = await supabase.from('creator_collaborations').delete().eq('id', id);
  if (error) throw error;
}

export async function getCreatorCollabBrands(): Promise<CreatorCollabBrand[]> {
  const { data, error } = await supabase.from('creator_collab_brands').select('*').order('brand_name');
  if (error) throw error;
  return data || [];
}

export async function saveCreatorCollabBrand(input: CreatorCollabBrandInput): Promise<CreatorCollabBrand> {
  const { data, error } = await supabase.from('creator_collab_brands').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function updateCreatorCollabBrand(id: string, input: CreatorCollabBrandInput): Promise<CreatorCollabBrand> {
  const { data, error } = await supabase
    .from('creator_collab_brands')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCreatorCollabBrand(id: string): Promise<void> {
  const { error } = await supabase.from('creator_collab_brands').delete().eq('id', id);
  if (error) throw error;
}

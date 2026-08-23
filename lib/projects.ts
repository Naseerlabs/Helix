import { createClient } from '@/lib/supabase/server'
import type { ChannelImportResult } from '@/lib/youtube/types'
import type { NicheBendingOpportunity } from '@/lib/workflow'

export type VideoProject = {
  id: string
  name: string
  minimum_rpm: number
  current_stage: number
  selected_model: string
  channel_data: ChannelImportResult | null
  dna: [string, string][] | null
  niche_bending: NicheBendingOpportunity[] | null
  selected_niche_bending: number
  topics: { title: string; angle: string; fit: number }[] | null
  selected_topic: number
  script_text: string | null
  image_prompts: { sentence: string; prompts: { text: string; charCount: number }[] }[] | null
}

const SELECT_COLUMNS = 'id,name,minimum_rpm,current_stage,selected_model,channel_data,dna,niche_bending,selected_niche_bending,topics,selected_topic,script_text,image_prompts'

export async function getOrCreateProject(userId: string): Promise<VideoProject> {
  const supabase = await createClient()
  const { data: existing, error: readError } = await supabase
    .from('video_projects')
    .select(SELECT_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (readError) throw readError
  if (existing) return existing as VideoProject

  const { data, error } = await supabase
    .from('video_projects')
    .insert({ user_id: userId, name: 'Stick Man Video', minimum_rpm: 3 })
    .select(SELECT_COLUMNS)
    .single()
  if (error) throw error
  return data as VideoProject
}

export async function updateProject(projectId: string, userId: string, updates: Partial<Pick<VideoProject, 'channel_data' | 'dna' | 'niche_bending' | 'selected_niche_bending' | 'topics' | 'selected_topic' | 'script_text' | 'image_prompts' | 'selected_model' | 'current_stage'>>) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('video_projects')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', projectId)
    .eq('user_id', userId)
  if (error) throw error
}
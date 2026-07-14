import { redirect } from 'next/navigation'
import { AutomationDashboard } from '@/components/automation-dashboard'
import { getOrCreateProject } from '@/lib/projects'
import { createClient } from '@/lib/supabase/server'

export default async function Home() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const project = await getOrCreateProject(user.id)
  return <AutomationDashboard project={project} userId={user.id} />
}

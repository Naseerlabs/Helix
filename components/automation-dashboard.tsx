"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, Check, ChevronDown, Circle, Clipboard, Download, ExternalLink, Loader2, Lock, LogOut, Play, RotateCcw, Settings2, Sparkles, Video } from "lucide-react"
import { MINIMUM_RPM, STAGES, createPrompt, scriptContent, parseSentences, validatePrompts, type NicheBendingOpportunity } from "@/lib/workflow"
import type { VideoProject } from "@/lib/projects"
import type { ImportResponse, ChannelImportResult } from "@/lib/youtube/types"
import { createClient } from "@/lib/supabase/client"

const number = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 })

type DashboardProps = { project: VideoProject; userId: string }

export function AutomationDashboard({ project, userId }: DashboardProps) {
  const [stage, setStage] = useState(project.current_stage)
  const [approvedThrough, setApprovedThrough] = useState(project.current_stage > 0 ? project.current_stage - 1 : -1)
  const [selectedTopic, setSelectedTopic] = useState(project.selected_topic ?? 0)
  const [notice, setNotice] = useState("")
  const [importResult, setImportResult] = useState<ChannelImportResult | null>(project.channel_data ?? null)
  const [loading, setLoading] = useState(false)
  const [scriptText, setScriptText] = useState(project.script_text ?? scriptContent)
  const [generatingScript, setGeneratingScript] = useState(false)
  const [extractedDna, setExtractedDna] = useState<[string, string][] | null>(project.dna ?? null)
  const [generatedTopics, setGeneratedTopics] = useState<{ title: string; angle: string; fit: number }[] | null>(project.topics ?? null)
  const [generatedNicheBending, setGeneratedNicheBending] = useState<NicheBendingOpportunity[] | null>(project.niche_bending ?? null)
  const [selectedNicheBending, setSelectedNicheBending] = useState(project.selected_niche_bending ?? 0)
  const [extractingDna, setExtractingDna] = useState(false)
  const [generatingTopics, setGeneratingTopics] = useState(false)
  const [generatingNicheBending, setGeneratingNicheBending] = useState(false)
  const [selectedModel, setSelectedModel] = useState<"claude" | "glm">((project.selected_model as "claude" | "glm") ?? "claude")
  const urlInputRef = useRef<HTMLInputElement>(null)
  const sentences = useMemo(() => parseSentences(scriptText), [scriptText])
  const prompts = useMemo(() => validatePrompts(sentences), [sentences])

  useEffect(() => { saveToSupabase({ selected_model: selectedModel }).catch(() => {}) }, [selectedModel])
  useEffect(() => { saveToSupabase({ selected_topic: selectedTopic }).catch(() => {}) }, [selectedTopic])

  const importChannel = async () => {
    const url = urlInputRef.current?.value.trim()
    if (!url) return setNotice("Enter a YouTube channel URL or ID.")
    setLoading(true)
    setNotice("Fetching channel data from YouTube…")
    try {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      })
      const data: ImportResponse = await res.json()
      if (data.error) {
        setNotice(`Error: ${data.error}`)
        return
      }
      if (!data.result) {
        setNotice("No data returned.")
        return
      }
      setImportResult(data.result)
      try { await saveToSupabase({ channel_data: data.result }) } catch {}
      setNotice(`Imported ${data.result.channel.title} — top video: ${number.format(data.result.topVideo.viewCount)} views`)
    } catch (err) {
      setNotice(`Failed: ${err instanceof Error ? err.message : "Unknown error"}`)
    } finally {
      setLoading(false)
    }
  }

  const handleExtractDna = async () => {
    if (!importResult) return setNotice("Import a channel first.")
    setExtractingDna(true)
    const modelName = selectedModel === "claude" ? "Claude Sonnet" : "GLM 5.2"
    setNotice(`Extracting DNA with ${modelName}…`)
    try {
      const res = await fetch("/api/extract-dna", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoTitle: importResult.topVideo.title,
          videoDescription: importResult.channel.description,
          viewCount: importResult.topVideo.viewCount,
          likeCount: importResult.topVideo.likeCount,
          model: selectedModel,
        }),
      })
      const data = await res.json()
      if (data.error) { setNotice(`DNA extraction error: ${data.error}`); return }
      setExtractedDna(data.dna)
      try { await saveToSupabase({ dna: data.dna }) } catch {}
      setNotice(`DNA extracted successfully with ${modelName}. Review and approve.`)
    } catch (err) {
      setNotice(`DNA extraction failed: ${err instanceof Error ? err.message : "Unknown error"}`)
    } finally {
      setExtractingDna(false)
    }
  }

  const handleGenerateNicheBending = async () => {
    const dna = extractedDna
    if (!dna) return setNotice("Extract DNA first.")
    setGeneratingNicheBending(true)
    const modelName = selectedModel === "claude" ? "Claude" : "GLM 5.2"
    setNotice(`Generating niche bending opportunities with ${modelName}…`)
    try {
      const res = await fetch("/api/generate-niche-bending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dna, channelData: importResult, model: selectedModel }),
      })
      const data = await res.json()
      if (data.error) { setNotice(`Niche bending error: ${data.error}`); return }
      setGeneratedNicheBending(data.nicheBending)
      setSelectedNicheBending(0)
      try { await saveToSupabase({ niche_bending: data.nicheBending, selected_niche_bending: 0 }) } catch {}
      setNotice(`Niche bending opportunities generated with ${modelName}. Select one and approve.`)
    } catch (err) {
      setNotice(`Niche bending failed: ${err instanceof Error ? err.message : "Unknown error"}`)
    } finally {
      setGeneratingNicheBending(false)
    }
  }

  const handleGenerateTopics = async () => {
    const dna = extractedDna
    if (!dna) return setNotice("Extract DNA first.")
    if (!generatedNicheBending || generatedNicheBending.length === 0) return setNotice("Generate niche bending first.")
    const selected = generatedNicheBending[selectedNicheBending]
    if (!selected) return setNotice("Select a niche bending direction first.")
    setGeneratingTopics(true)
    const modelName = selectedModel === "claude" ? "Claude" : "GLM 5.2"
    setNotice(`Generating topics with ${modelName}…`)
    try {
      const res = await fetch("/api/generate-topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dna, selectedNicheBending: selected, model: selectedModel }),
      })
      const data = await res.json()
      if (data.error) { setNotice(`Topic generation error: ${data.error}`); return }
      setGeneratedTopics(data.topics)
      setSelectedTopic(0)
      try { await saveToSupabase({ topics: data.topics, selected_topic: 0 }) } catch {}
      setNotice(`Topics generated with ${modelName}. Select one and approve.`)
    } catch (err) {
      setNotice(`Topic generation failed: ${err instanceof Error ? err.message : "Unknown error"}`)
    } finally {
      setGeneratingTopics(false)
    }
  }

  const handleGenerateScript = async () => {
    const topic = (generatedTopics ?? [])[selectedTopic]
    if (!topic) return setNotice("Select a topic first.")
    setGeneratingScript(true)
    const modelName = selectedModel === "claude" ? "Claude" : "GLM 5.2"
    setNotice(`Generating script with ${modelName}…`)
    try {
      const res = await fetch("/api/generate-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dna: extractedDna, topicTitle: topic.title, topicAngle: topic.angle, model: selectedModel }),
      })
      const data = await res.json()
      if (data.error) {
        setNotice(`Generation error: ${data.error}`)
        return
      }
      setScriptText(data.script)
      try { await saveToSupabase({ script_text: data.script }) } catch {}
      setNotice(`Script generated with ${modelName}. Review and edit below.`)
    } catch (err) {
      setNotice(`Generation failed: ${err instanceof Error ? err.message : "Unknown error"}`)
    } finally {
      setGeneratingScript(false)
    }
  }

  const canOpen = (index: number) => index <= approvedThrough + 1

  const saveToSupabase = async (updates: Record<string, unknown>) => {
    const supabase = createClient()
    const { error } = await supabase.from('video_projects').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', project.id).eq('user_id', userId)
    if (error) throw new Error(error.message)
  }

  const approve = async () => {
    const nextStage = Math.min(stage + 1, STAGES.length - 1)
    try {
      const stageData: Record<string, unknown> = { current_stage: nextStage }
      if (stage === 0 && importResult) stageData.channel_data = importResult
      if (stage === 1 && extractedDna) stageData.dna = extractedDna
      if (stage === 2 && generatedNicheBending) { stageData.niche_bending = generatedNicheBending; stageData.selected_niche_bending = selectedNicheBending }
      if (stage === 3) { stageData.topics = generatedTopics; stageData.selected_topic = selectedTopic }
      if (stage === 4) stageData.script_text = scriptText
      if (stage === 5) stageData.image_prompts = validatePrompts(sentences)
      stageData.selected_model = selectedModel
      await saveToSupabase(stageData)
    } catch (err) {
      return setNotice(`Save failed: ${err instanceof Error ? err.message : "Unknown error"}`)
    }
    const supabase = createClient()
    const { error: artifactError } = await supabase.rpc('create_workflow_approval', {
      p_project_id: project.id,
      p_stage: stage,
      p_artifact_type: STAGES[stage].toLowerCase().replaceAll(' ', '_'),
      p_content: { approved: true, minimum_rpm: project.minimum_rpm },
    })
    if (artifactError) setNotice(`Approval log failed: ${artifactError.message} (data saved)`)
    setApprovedThrough((value) => Math.max(value, stage))
    setNotice(`${STAGES[stage]} approved and saved to Supabase.`)
    setStage(nextStage)
  }

  const signOut = async () => {
    await createClient().auth.signOut()
    window.location.href = '/auth/login'
  }

  const resetFromHere = () => {
    setApprovedThrough(Math.min(approvedThrough, stage - 1))
    setNotice("Downstream approvals were cleared.")
  }

  const download = (name: string, content: string) => {
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }))
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = name
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice(`${name} downloaded.`)
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-14 items-center justify-between border-b border-border px-4 md:px-6">
        <div className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground"><Play className="size-4 fill-current" /></span>
          <div><p className="text-sm font-semibold tracking-tight">FRAMEWORK</p><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Stickman content OS</p></div>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground sm:flex"><Circle className="size-2 fill-success text-success" /> Supabase connected <span className="text-border">/</span> {project.name}</div>
        <div className="flex items-center gap-2"><button className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground" aria-label="Settings"><Settings2 className="size-4" /></button><button onClick={signOut} className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground" aria-label="Sign out"><LogOut className="size-4" /></button></div>
      </header>

      <div className="mx-auto flex max-w-[1440px] flex-col lg:min-h-[calc(100vh-3.5rem)] lg:flex-row">
        <aside className="border-b border-border p-4 lg:w-60 lg:border-r lg:border-b-0 lg:p-5">
          <div className="mb-5 flex items-center justify-between"><p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Production flow</p><span className="font-mono text-xs text-muted-foreground">{approvedThrough + 1}/{STAGES.length}</span></div>
          <nav aria-label="Workflow stages" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:flex lg:flex-col">
            {STAGES.map((label, index) => {
              const approved = index <= approvedThrough
              const active = index === stage
              return <button key={label} disabled={index > approvedThrough + 1} onClick={() => setStage(index)} className={`flex min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs transition-colors ${active ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-card"} disabled:cursor-not-allowed disabled:opacity-40`}>
                <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${approved ? "border-success bg-success text-success-foreground" : active ? "border-primary text-primary" : "border-border"}`}>{approved ? <Check className="size-3" /> : index <= approvedThrough + 1 ? index + 1 : <Lock className="size-2.5" />}</span>
                <span className="truncate">{label}</span>
              </button>
            })}
          </nav>
          <div className="mt-6 hidden rounded-xl border border-border bg-card p-3 lg:block"><p className="text-xs font-medium">Human approval is on</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Every stage pauses before the next operation starts.</p></div>
        </aside>

        <main className="min-w-0 flex-1 p-4 md:p-6 lg:p-8">
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><span className="font-mono">STEP {String(stage + 1).padStart(2, "0")}</span><span>/</span><span>HUMAN REVIEW</span></div><h1 className="text-balance text-3xl font-medium tracking-[-0.04em] md:text-4xl">{STAGES[stage]}</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{stageDescription[stage]}</p></div>
            <label className="flex shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"><Sparkles className="size-4 text-primary" /><span className="text-muted-foreground">Model</span><select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value as "claude" | "glm")} className="bg-transparent font-medium outline-none" aria-label="AI model"><option value="claude">Claude</option><option value="glm">GLM 5.2</option></select><ChevronDown className="size-3 text-muted-foreground" /></label>
          </div>

          <section className="min-h-[370px]">
            {stage === 0 && <ImportStage importResult={importResult} loading={loading} urlInputRef={urlInputRef} importChannel={importChannel} />}
            {stage === 1 && <DnaStage extractedDna={extractedDna} extracting={extractingDna} importResult={importResult} onExtract={handleExtractDna} selectedModel={selectedModel} />}
            {stage === 2 && <NicheBendingStage generatedNicheBending={generatedNicheBending} selectedNicheBending={selectedNicheBending} setSelectedNicheBending={setSelectedNicheBending} generating={generatingNicheBending} onGenerate={handleGenerateNicheBending} selectedModel={selectedModel} />}
            {stage === 3 && <TopicStage selectedTopic={selectedTopic} setSelectedTopic={setSelectedTopic} topics={generatedTopics} generating={generatingTopics} onGenerate={handleGenerateTopics} selectedModel={selectedModel} />}
            {stage === 4 && <ScriptStage scriptText={scriptText} setScriptText={setScriptText} sentences={sentences} generating={generatingScript} onGenerate={handleGenerateScript} selectedModel={selectedModel} />}
            {stage === 5 && <PromptStage prompts={prompts} />}
            {stage === 6 && <ExportStage download={download} sentences={sentences} />}
          </section>

          <footer className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-h-5 text-xs text-muted-foreground" role="status">{notice || "Review the evidence before approving this stage."}</div>
            <div className="flex gap-2"><button onClick={resetFromHere} className="flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-xs font-medium hover:bg-card"><RotateCcw className="size-3.5" /> Request changes</button><button onClick={approve} disabled={stage === 2 && (!generatedNicheBending || generatedNicheBending.length === 0)} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"><Check className="size-3.5" /> Approve & continue</button></div>
          </footer>
        </main>
      </div>
    </div>
  )
}

const stageDescription = [
  "Paste a YouTube channel URL. The system fetches channel stats and picks the most-viewed video.",
  "Review the creative DNA extracted from the winning video — hook, structure, pacing, emotion.",
  "Generate and select a niche bending direction — apply the proven format to an underserved niche.",
  "Select an original angle built from the approved creative framework and niche direction.",
  "Review every sentence, duration estimate, and 50-character limit.",
  "Confirm one consistent stickman image prompt for every script sentence.",
  "Package approved evidence, script, and prompts for your production tools.",
]

function ImportStage({ importResult, loading, urlInputRef, importChannel }: {
  importResult: ChannelImportResult | null
  loading: boolean
  urlInputRef: React.RefObject<HTMLInputElement | null>
  importChannel: () => Promise<void>
}) {
  return <div className="flex flex-col gap-4">
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row">
      <label className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3">
        <Video className="size-4 text-muted-foreground" />
        <input ref={urlInputRef} className="h-10 w-full bg-transparent text-sm outline-none" defaultValue="https://youtube.com/@channelname" onKeyDown={(e) => e.key === "Enter" && importChannel()} aria-label="YouTube channel URL" />
      </label>
      <button onClick={importChannel} disabled={loading} className="flex items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-xs font-medium text-secondary-foreground disabled:opacity-50">
        {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
        {loading ? "Importing…" : "Import Channel"}
      </button>
    </div>

    {!importResult && !loading && <div className="rounded-xl border border-border bg-card p-8 text-center"><Video className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 text-sm text-muted-foreground">Paste a YouTube channel URL above to get started.</p><p className="mt-1 text-xs text-muted-foreground">Supports formats: youtube.com/@handle, youtube.com/channel/UCxxx, or channel ID</p></div>}

    {loading && <div className="flex items-center justify-center rounded-xl border border-border bg-card p-8"><Loader2 className="size-6 animate-spin text-primary" /></div>}

    {importResult && <ChannelPreview result={importResult} />}
  </div>
}

function ChannelPreview({ result }: { result: ChannelImportResult }) {
  const { channel, topVideo, medianViews, estimatedRpm, rpmConfidence } = result

  return <div className="flex flex-col gap-4">
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start gap-4">
        {channel.thumbnail && <img src={channel.thumbnail} alt={channel.title} className="size-14 rounded-full" />}
        <div className="flex-1">
          <h3 className="text-lg font-semibold">{channel.title}</h3>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span>{number.format(channel.subscriberCount)} subscribers</span>
            <span>{channel.videoCount} videos</span>
            <span>{number.format(channel.viewCount)} total views</span>
          </div>
          {channel.description && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{channel.description}</p>}
        </div>
        <div className="text-right">
          <p className="font-mono text-lg text-success">${estimatedRpm.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">Est. RPM · {rpmConfidence} confidence</p>
        </div>
      </div>
    </div>

    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="border-b border-border px-4 py-2.5"><p className="text-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">Top video by views</p></div>
      <div className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex size-24 shrink-0 items-center justify-center rounded-lg bg-muted"><Play className="size-6 text-primary" /></div>
          <div className="flex-1">
            <p className="font-semibold">{topVideo.title}</p>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span>{number.format(topVideo.viewCount)} views</span>
              <span>{Math.floor(parseInt(topVideo.duration.replace(/\D/g, "")) / 60)}:{String(parseInt(topVideo.duration.replace(/\D/g, "")) % 60).padStart(2, "0")} min</span>
              <span>{new Date(topVideo.publishedAt).toLocaleDateString()}</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Median</p>
            <p className="font-mono">{number.format(medianViews)}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
}

function DnaStage({ extractedDna, extracting, importResult, onExtract, selectedModel }: {
  extractedDna: [string, string][] | null
  extracting: boolean
  importResult: ChannelImportResult | null
  onExtract: () => Promise<void>
  selectedModel: "claude" | "glm"
}) {
  const modelName = selectedModel === "claude" ? "Claude" : "GLM 5.2"
  return <div className="flex flex-col gap-4">
    <div className="flex items-center gap-3">
      <button onClick={onExtract} disabled={extracting || !importResult} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">
        {extracting ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
        {extracting ? "Extracting…" : `Extract DNA with ${modelName}`}
      </button>
      <span className="text-xs text-muted-foreground">Uses the imported video data</span>
    </div>
    {!extractedDna && !extracting && <div className="rounded-xl border border-border bg-card p-8 text-center"><p className="text-sm text-muted-foreground">Import a channel and click "Extract DNA" to analyze the top video.</p></div>}
    {extracting && <div className="flex items-center justify-center rounded-xl border border-border bg-card p-8"><Loader2 className="size-6 animate-spin text-primary" /></div>}
    {extractedDna && <div className="grid gap-3 sm:grid-cols-2">{extractedDna.map(([label, value], i) => <div key={label} className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2"><span className="font-mono text-[10px] text-primary">0{i + 1}</span><p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</p></div><p className="mt-3 text-sm leading-relaxed">{value}</p><p className="mt-3 text-[10px] text-muted-foreground">{modelName} inference</p></div>)}</div>}
  </div>
}
 
function NicheBendingStage({ generatedNicheBending, selectedNicheBending, setSelectedNicheBending, generating, onGenerate, selectedModel }: {
  generatedNicheBending: NicheBendingOpportunity[] | null
  selectedNicheBending: number
  setSelectedNicheBending: (n: number) => void
  generating: boolean
  onGenerate: () => Promise<void>
  selectedModel: "claude" | "glm"
}) {
  const modelName = selectedModel === "claude" ? "Claude" : "GLM 5.2"
  const canApprove = generatedNicheBending && generatedNicheBending.length > 0
  return <div className="flex flex-col gap-4">
    <div className="flex items-center gap-3">
      <button onClick={onGenerate} disabled={generating} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">
        {generating ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
        {generating ? "Generating…" : `Generate Niche Bending with ${modelName}`}
      </button>
      <span className="text-xs text-muted-foreground">Apply the proven format to underserved niches</span>
    </div>
    {!generatedNicheBending && !generating && <div className="rounded-xl border border-border bg-card p-8 text-center"><p className="text-sm text-muted-foreground">Extract DNA first, then generate niche bending opportunities.</p></div>}
    {generating && <div className="flex items-center justify-center rounded-xl border border-border bg-card p-8"><Loader2 className="size-6 animate-spin text-primary" /></div>}
    {generatedNicheBending && <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">Select ONE niche direction. Topics will be generated within this niche using the proven DNA format.</p>
      {generatedNicheBending.map((nb, i) => (
        <button
          key={nb.niche}
          onClick={() => setSelectedNicheBending(i)}
          className={`flex flex-col gap-3 rounded-xl border p-4 text-left ${selectedNicheBending === i ? "border-primary bg-primary-subtle" : "border-border bg-card"}`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${selectedNicheBending === i ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                  {selectedNicheBending === i && <Check className="size-3" />}
                </span>
                <div>
                  <p className="font-medium">{nb.niche}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{nb.description}</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-lg bg-background p-2"><span className="text-muted-foreground">Viral Potential</span><p className="font-mono text-lg">{nb.viralPotential}</p></div>
                <div className="rounded-lg bg-background p-2"><span className="text-muted-foreground">Blue Ocean</span><p className="font-mono text-lg">{nb.blueOceanScore}</p></div>
                <div className="rounded-lg bg-background p-2"><span className="text-muted-foreground">Novelty</span><p className="font-mono text-lg">{nb.novelty}</p></div>
                <div className="rounded-lg bg-background p-2"><span className="text-muted-foreground">Audience</span><p className="font-mono text-lg">{nb.audiencePotential}</p></div>
              </div>
              <div className="mt-3">
                <p className="text-xs font-medium text-muted-foreground">Original Format: <span className="text-foreground">{nb.originalFormat}</span></p>
                <p className="text-xs font-medium text-muted-foreground">Why Format Fits: <span className="text-foreground">{nb.formatFitReason}</span></p>
              </div>
              <div className="mt-2">
                <p className="text-xs font-medium text-muted-foreground">Example Angles:</p>
                <ul className="mt-1 list-disc list-inside text-xs text-muted-foreground">
                  {nb.exampleAngles.map((angle, ai) => <li key={ai}>{angle}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </button>
      ))}
    </div>}
  </div>
}

function TopicStage({ selectedTopic, setSelectedTopic, topics, generating, onGenerate, selectedModel }: {
  selectedTopic: number
  setSelectedTopic: (n: number) => void
  topics: { title: string; angle: string; fit: number }[] | null
  generating: boolean
  onGenerate: () => Promise<void>
  selectedModel: "claude" | "glm"
}) {
  const modelName = selectedModel === "claude" ? "Claude" : "GLM 5.2"
  return <div className="flex flex-col gap-4">
    <div className="flex items-center gap-3">
      <button onClick={onGenerate} disabled={generating} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">
        {generating ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
        {generating ? "Generating…" : `Generate Topics with ${modelName}`}
      </button>
      <span className="text-xs text-muted-foreground">Topics from DNA + selected niche bending direction</span>
    </div>
    {!topics && !generating && <div className="rounded-xl border border-border bg-card p-8 text-center"><p className="text-sm text-muted-foreground">Select a niche bending direction, then generate topic ideas.</p></div>}
    {generating && <div className="flex items-center justify-center rounded-xl border border-border bg-card p-8"><Loader2 className="size-6 animate-spin text-primary" /></div>}
    {topics && <div className="flex flex-col gap-3">{topics.map((t, i) => <button key={t.title} onClick={() => setSelectedTopic(i)} className={`flex items-start gap-4 rounded-xl border p-4 text-left ${selectedTopic === i ? "border-primary bg-primary-subtle" : "border-border bg-card"}`}><span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${selectedTopic === i ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{selectedTopic === i && <Check className="size-3" />}</span><div className="flex-1"><p className="font-medium">{t.title}</p><p className="mt-1 text-sm text-muted-foreground">{t.angle}</p></div><span className="font-mono text-xs text-muted-foreground">{t.fit}% fit</span></button>)}</div>}
  </div>
}

function ScriptStage({ scriptText, setScriptText, sentences, generating, onGenerate, selectedModel }: {
  scriptText: string
  setScriptText: (v: string) => void
  sentences: string[]
  generating: boolean
  onGenerate: () => Promise<void>
  selectedModel: "claude" | "glm"
}) {
  const wordCount = scriptText.split(/\s+/).filter(Boolean).length
  const modelName = selectedModel === "claude" ? "Claude" : "GLM 5.2"
  return <div className="flex flex-col gap-4">
    <div className="flex items-center gap-3">
      <button onClick={onGenerate} disabled={generating} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">
        {generating ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
        {generating ? "Generating…" : `Generate with ${modelName}`}
      </button>
      <span className="text-xs text-muted-foreground">Uses the approved DNA and selected topic</span>
    </div>
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="text-xs font-medium">SCRIPT</p>
        <div className="flex gap-4 font-mono text-[10px] text-muted-foreground">
          <span>{wordCount} words</span>
          <span>~{Math.max(1, Math.ceil(wordCount / 150))} min</span>
          <span>{sentences.length} sentences</span>
        </div>
      </div>
      <textarea
        value={scriptText}
        onChange={(e) => setScriptText(e.target.value)}
        className="w-full resize-y bg-transparent p-4 text-sm leading-relaxed outline-none"
        rows={14}
      />
    </div>
  </div>
}

function PromptStage({ prompts }: { prompts: { sentence: string; prompts: { text: string; charCount: number }[]; valid: boolean }[] }) {
  const totalPrompts = prompts.reduce((sum, p) => sum + p.prompts.length, 0)
  const validCount = prompts.filter((p) => p.valid).length
  let promptIndex = 0
  return <div className="flex flex-col gap-2">
    <div className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground">
      <span className="font-medium">Scene description max 50 characters per prompt</span>
      <span className="ml-4">{validCount}/{prompts.length} sentences pass</span>
      <span className="ml-4">{totalPrompts} total prompts</span>
    </div>
    {prompts.map((p, si) => {
      return <div key={si} className="rounded-xl border border-border bg-card p-4">
        <p className="mb-3 text-sm font-medium">{p.sentence}</p>
        <div className="flex flex-col gap-2">
          {p.prompts.map((pr, pi) => {
            promptIndex++
            return <div key={pi} className="flex items-start gap-3 rounded-lg bg-background p-3">
              <span className="font-mono text-[10px] text-primary">P{String(promptIndex).padStart(3, "0")}</span>
              <p className="flex-1 text-xs leading-relaxed text-muted-foreground">{pr.text}</p>
              <span className={`font-mono text-xs ${pr.charCount <= 50 ? "text-success" : "text-destructive"}`}>
                {pr.charCount}/50
              </span>
            </div>
          })}
        </div>
      </div>
    })}
  </div>
}

function ExportStage({ download, sentences }: { download: (name: string, content: string) => void; sentences: string[] }) {
  const allPrompts = validatePrompts(sentences)
  let promptIndex = 0
  const promptContent = allPrompts.map((p) => {
    const promptLines = p.prompts.map((pr) => {
      promptIndex++
      return `  P${String(promptIndex).padStart(3, "0")}: ${pr.text}`
    }).join("\n")
    return `${p.sentence}\n${promptLines}`
  }).join("\n\n")
  let csvIndex = 0
  const csvRows = allPrompts.flatMap((p) => p.prompts.map((pr) => {
    csvIndex++
    return `"${p.sentence.replace(/"/g, '""')}",${pr.charCount},"${pr.text.replace(/"/g, '""')}"`
  }))
  const csvContent = "sentence,scene_chars,prompt\n" + csvRows.join("\n")
  return <div className="grid gap-4 sm:grid-cols-2">
    <ExportCard icon={<Download className="size-5" />} title="Production package" detail="Plain text · script and prompts" action={() => download("stickman-production.txt", promptContent)} />
    <ExportCard icon={<Clipboard className="size-5" />} title="Script spreadsheet" detail="CSV · sentence, prompt" action={() => download("stickman-script.csv", csvContent)} />
    <ExportCard icon={<ExternalLink className="size-5" />} title="Google Sheets" detail="Connect Google credentials to enable" disabled />
    <ExportCard icon={<ExternalLink className="size-5" />} title="Google Docs" detail="Connect Google credentials to enable" disabled />
  </div>
}

function ExportCard({ icon, title, detail, action, disabled }: { icon: React.ReactNode; title: string; detail: string; action?: () => void; disabled?: boolean }) {
  return <button disabled={disabled} onClick={action} className="flex items-center gap-4 rounded-xl border border-border bg-card p-5 text-left disabled:opacity-40"><span className="flex size-10 items-center justify-center rounded-full bg-accent text-primary">{icon}</span><span className="flex-1"><span className="block text-sm font-medium">{title}</span><span className="mt-1 block text-xs text-muted-foreground">{detail}</span></span><ArrowRight className="size-4 text-muted-foreground" /></button>
}

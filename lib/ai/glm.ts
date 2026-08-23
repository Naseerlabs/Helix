import type { NicheBendingOpportunity } from '@/lib/workflow'
import type { ChannelImportResult } from '@/lib/youtube/types'

const GLM_ENDPOINT = "https://open.bigmodel.cn/api/paas/v4/chat/completions"

type Message = { role: "system" | "user" | "assistant"; content: string }

type GlmResponse = {
  choices: { message: { content: string } }[]
  usage?: { total_tokens: number; prompt_tokens: number; completion_tokens: number }
}

/** Strip markdown code fences and trailing whitespace so JSON.parse won't choke */
function stripCodeFences(raw: string): string {
  return raw
    .replace(/```(?:json)?\s*/gi, "")
    .replace(/```\s*$/gi, "")
    .trim()
}

async function glmRequest(params: {
  system: string
  user: string
  maxTokens?: number
  temperature?: number
}): Promise<string> {
  const apiKey = (process.env.GLM_API_KEY ?? "").trim()
  if (!apiKey) throw new Error("GLM_API_KEY is not set in .env.local")

  const res = await fetch(GLM_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "glm-5.2",
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: params.user },
      ],
      temperature: params.temperature ?? 0.7,
      max_tokens: params.maxTokens ?? 4096,
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`GLM API error ${res.status}: ${text}`)
  }

  const data = (await res.json()) as GlmResponse
  const text = data.choices?.[0]?.message?.content?.trim()
  if (!text) throw new Error("GLM returned empty response")
  return text
}

export async function extractDna(params: {
  videoTitle: string
  videoDescription: string
  viewCount: number
  likeCount: number
}): Promise<[string, string][]> {
  const system = "You are a YouTube content analyst. Extract creative DNA from video metadata. Always respond with valid JSON only."

  const prompt = `Analyze this YouTube video and extract its creative DNA:

Title: "${params.videoTitle}"
Description: "${params.videoDescription}"
Stats: ${params.viewCount.toLocaleString()} views, ${params.likeCount.toLocaleString()} likes

Extract exactly these 6 dimensions as a JSON array of [label, value] pairs:

1. Hook pattern - How does it grab attention in first seconds?
2. Core promise - What does it promise the viewer?
3. Narrative - How is the story organized?
4. Pacing - How frequently does it introduce new information or beats?
5. Emotion - What emotional journey does it take the viewer through?
6. Retention - What devices keep viewers watching?

Respond with ONLY a valid JSON array like this:
[["Hook pattern", "..."], ["Core promise", "..."], ...]`

  const text = await glmRequest({ system, user: prompt, maxTokens: 1500 })
  const parsed = JSON.parse(stripCodeFences(text)) as [string, string][]
  if (!Array.isArray(parsed) || parsed.length !== 6) {
    throw new Error("Invalid DNA format from GLM")
  }
  return parsed
}

export async function generateNicheBending(params: {
  dna: [string, string][]
  channelData?: ChannelImportResult
}): Promise<NicheBendingOpportunity[]> {
  const dnaBlock = params.dna.map(([l, v]) => `- ${l}: ${v}`).join("\n")
  const channelInfo = params.channelData ? `
CHANNEL CONTEXT:
- Channel: ${params.channelData.channel.title}
- Description: ${params.channelData.channel.description || "N/A"}
- Subscribers: ${params.channelData.channel.subscriberCount.toLocaleString()}
- Total videos: ${params.channelData.channel.videoCount}
- Top video: "${params.channelData.topVideo.title}" (${params.channelData.topVideo.viewCount.toLocaleString()} views)
` : ""

  const system = "You are a YouTube content strategist specializing in niche bending — applying proven content formats to new, underserved markets. Always respond with valid JSON only."

  const prompt = `Analyze this proven YouTube content DNA and identify 3-5 Niche Bending opportunities — new, underserved, or Blue Ocean niches where this EXACT format would thrive.

PROVEN CONTENT DNA:
${dnaBlock}

${channelInfo}

Your task: Generate 3-5 Niche Bending opportunities. For each, identify a NEW niche direction where this specific format (hook, structure, pacing, emotion, retention) would work exceptionally well.

Each opportunity must contain:
- niche: The specific niche name (e.g., "AI-assisted elderly care", "Micro-habitat aquascaping")
- description: 2-3 sentences explaining the niche and why it's underserved
- originalFormat: Which specific format element from the DNA transfers best (hook, narrative structure, pacing, emotion arc, or retention device)
- formatFitReason: Why this format fits THIS specific niche (audience psychology, platform dynamics, content gaps)
- viralPotential: 0-100 score based on format virality + niche demand
- blueOceanScore: 0-100 score based on competition saturation (100 = zero competition)
- novelty: 0-100 score based on how fresh the format-niche combination feels
- audiencePotential: 0-100 score based on TAM and engagement depth
- exampleAngles: 3 specific video topic angles within this niche using this format

Requirements:
- Do NOT suggest the original channel's niche
- Do NOT suggest generic broad categories (e.g., "fitness", "cooking")
- Target specific, underserved sub-niches with engaged communities
- Scores must be integers 0-100
- All fields required

Respond with ONLY a valid JSON array:
[{"niche": "...", "description": "...", "originalFormat": "...", "formatFitReason": "...", "viralPotential": 85, "blueOceanScore": 78, "novelty": 92, "audiencePotential": 88, "exampleAngles": ["...", "...", "..."]}, ...]`

  const text = await glmRequest({ system, user: prompt, maxTokens: 3000 })
  const parsed = JSON.parse(stripCodeFences(text)) as NicheBendingOpportunity[]
  if (!Array.isArray(parsed) || parsed.length < 3 || parsed.length > 5) {
    throw new Error("Invalid niche bending format from GLM: expected 3-5 opportunities")
  }
  return parsed
}

export async function generateTopics(params: {
  dna: [string, string][]
  selectedNicheBending?: NicheBendingOpportunity
}): Promise<{ title: string; angle: string; fit: number }[]> {
  const dnaBlock = params.dna.map(([l, v]) => `- ${l}: ${v}`).join("\n")
  
  let nicheContext = ""
  if (params.selectedNicheBending) {
    const nb = params.selectedNicheBending
    nicheContext = `
SELECTED NICHE BENDING DIRECTION:
- Niche: ${nb.niche}
- Description: ${nb.description}
- Original Format Element: ${nb.originalFormat}
- Why Format Fits: ${nb.formatFitReason}
- Example Angles: ${nb.exampleAngles.join("; ")}
- Viral Potential: ${nb.viralPotential}/100
- Blue Ocean Score: ${nb.blueOceanScore}/100
- Novelty: ${nb.novelty}/100
- Audience Potential: ${nb.audiencePotential}/100

Generate topics SPECIFICALLY for this niche direction while preserving the proven DNA format.`
  }

  const system = "You are a creative YouTube topic strategist. Generate original video topics based on creative DNA analysis AND a selected niche bending direction. Always respond with valid JSON only."

  const prompt = `Based on this video DNA framework${nicheContext ? " and selected niche bending direction" : ""}, generate 3 original YouTube video topics:

${dnaBlock}
${nicheContext}

Requirements:
- Topics must be original (not copy the source video's exact topic)
- Each topic should have a clear angle that differentiates it
- Topics must fit the stickman animation format
- Each topic must be copyright-safe
${nicheContext ? "- Topics MUST belong to the selected niche while preserving the successful format DNA" : ""}

Respond with ONLY a valid JSON array:
[{"title": "Topic title here", "angle": "Unique angle description", "fit": 95}, ...]

Where "fit" is a 0-100 score showing how well the topic matches the DNA${nicheContext ? " and niche direction" : ""}.`

  const text = await glmRequest({ system, user: prompt, maxTokens: 2000 })
  const parsed = JSON.parse(stripCodeFences(text)) as { title: string; angle: string; fit: number }[]
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("Invalid topics format from GLM")
  }
  return parsed.map((t, i) => ({ title: t.title, angle: t.angle, fit: t.fit ?? (100 - i * 5) }))
}

export async function generateScript(params: {
  dna: [string, string][]
  topicTitle: string
  topicAngle: string
}): Promise<string> {
  const { dna, topicTitle, topicAngle } = params

  const dnaBlock = dna.map(([label, value]) => `- ${label}: ${value}`).join("\n")

  const systemPrompt = `You are a professional YouTube script writer specializing in stickman animation videos. Write scripts that are engaging, conversational, and optimized for voiceover narration. Each sentence should be clear and concise for visual pairing with simple stickman illustrations.`

  const userPrompt = `Write a full YouTube script for a stickman animation video with the following specifications:

TOPIC: ${topicTitle}
ANGLE: ${topicAngle}

VIDEO DNA (creative framework to follow):
${dnaBlock}

REQUIREMENTS:
- Write in natural, conversational English as if speaking to a friend
- Length: let the topic determine the length. If the topic is deep/complex, go 10-12 minutes (1500-1800 words). If it's lighter, keep it 6-8 minutes (900-1200 words). Don't force a specific length — let the content breathe.
- Start with a strong, curiosity-driven hook in the first 15 seconds
- Follow the narrative structure: Problem -> Tension -> Visual proof -> Simple rule
- Include clear transitions between sections
- End with a compelling call to action
- Use simple language that works well with stickman visuals
- Each sentence should be complete and end with a period
- Avoid complex metaphors that would be hard to illustrate
- Keep a consistent tone throughout

Write only the script content. Do not include scene directions, timestamps, or notes. Just the narration text.`

  const res = await fetch(GLM_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: "glm-5.2",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.8,
      max_tokens: 4096,
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`GLM API error ${res.status}: ${text}`)
  }

  const data = (await res.json()) as GlmResponse
  const script = data.choices?.[0]?.message?.content?.trim()
  if (!script) throw new Error("GLM returned empty response")

  return script
}
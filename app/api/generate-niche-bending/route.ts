import { NextResponse } from "next/server"
import { generateNicheBending as claudeGenerateNicheBending } from "@/lib/ai/claude"
import { generateNicheBending as glmGenerateNicheBending } from "@/lib/ai/glm"
import type { ChannelImportResult } from "@/lib/youtube/types"
import type { NicheBendingOpportunity } from "@/lib/workflow"

export async function POST(request: Request) {
  try {
    const { dna, channelData, model } = await request.json() as {
      dna: [string, string][]
      channelData?: ChannelImportResult
      model?: "claude" | "glm"
    }
    if (!dna || !Array.isArray(dna)) {
      return NextResponse.json({ nicheBending: null, error: "DNA data is required" }, { status: 400 })
    }
    const generateNicheBending = model === "glm" ? glmGenerateNicheBending : claudeGenerateNicheBending
    const nicheBending = await generateNicheBending({ dna, channelData })
    return NextResponse.json({ nicheBending })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ nicheBending: null, error: message }, { status: 500 })
  }
}
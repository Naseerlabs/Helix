import { NextResponse } from "next/server"
import { generateTopics as claudeGenerateTopics } from "@/lib/ai/claude"
import { generateTopics as glmGenerateTopics } from "@/lib/ai/glm"
import type { NicheBendingOpportunity } from "@/lib/workflow"

export async function POST(request: Request) {
  try {
    const { dna, selectedNicheBending, model } = await request.json() as {
      dna: [string, string][]
      selectedNicheBending?: NicheBendingOpportunity
      model?: "claude" | "glm"
    }
    if (!dna || !Array.isArray(dna)) {
      return NextResponse.json({ topics: null, error: "DNA data is required" }, { status: 400 })
    }
    const generateTopics = model === "glm" ? glmGenerateTopics : claudeGenerateTopics
    const topics = await generateTopics({ dna, selectedNicheBending })
    return NextResponse.json({ topics })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ topics: null, error: message }, { status: 500 })
  }
}
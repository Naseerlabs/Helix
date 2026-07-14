import { NextResponse } from "next/server"
import { generateScript as glmGenerateScript } from "@/lib/ai/glm"
import { generateScript as claudeGenerateScript } from "@/lib/ai/claude"

export async function POST(request: Request) {
  try {
    const { dna, topicTitle, topicAngle, model } = await request.json() as {
      dna: [string, string][]
      topicTitle: string
      topicAngle: string
      model?: "claude" | "glm"
    }
    if (!topicTitle || !topicAngle) {
      return NextResponse.json({ error: "Topic is required" }, { status: 400 })
    }
    const generateScript = model === "claude" ? claudeGenerateScript : glmGenerateScript
    const script = await generateScript({ dna, topicTitle, topicAngle })
    return NextResponse.json({ script })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

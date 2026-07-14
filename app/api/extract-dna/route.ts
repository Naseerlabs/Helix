import { NextResponse } from "next/server"
import { extractDna as claudeExtractDna } from "@/lib/ai/claude"
import { extractDna as glmExtractDna } from "@/lib/ai/glm"

export async function POST(request: Request) {
  try {
    const { videoTitle, videoDescription, viewCount, likeCount, model } = await request.json() as {
      videoTitle: string
      videoDescription: string
      viewCount: number
      likeCount: number
      model?: "claude" | "glm"
    }
    if (!videoTitle) {
      return NextResponse.json({ dna: null, error: "Video title is required" }, { status: 400 })
    }
    const extractDna = model === "glm" ? glmExtractDna : claudeExtractDna
    const dna = await extractDna({ videoTitle, videoDescription, viewCount, likeCount })
    return NextResponse.json({ dna })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ dna: null, error: message }, { status: 500 })
  }
}

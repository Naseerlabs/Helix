import { NextResponse } from "next/server"
import { getChannelByUrl } from "@/lib/youtube/search"
import type { ImportResponse } from "@/lib/youtube/types"

export async function POST(request: Request) {
  try {
    const { url } = await request.json() as { url: string }
    if (!url || typeof url !== "string" || url.trim().length === 0) {
      return NextResponse.json({ result: null, error: "Channel URL is required" } satisfies ImportResponse, { status: 400 })
    }
    const result = await getChannelByUrl(url.trim())
    return NextResponse.json({ result } satisfies ImportResponse)
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ result: null, error: message } satisfies ImportResponse, { status: 500 })
  }
}

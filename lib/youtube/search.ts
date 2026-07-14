import type { YouTubeChannelItem, YouTubeVideoItem, ChannelImportResult } from "./types"

const YT_BASE = "https://www.googleapis.com/youtube/v3"

function youtubeFetch<T>(path: string, params: Record<string, string>) {
  const search = new URLSearchParams({ key: process.env.YOUTUBE_API_KEY!, ...params })
  return fetch(`${YT_BASE}${path}?${search}`).then((r) => {
    if (!r.ok) throw new Error(`YouTube API error ${r.status}: ${r.statusText}`)
    return r.json() as Promise<T>
  })
}

function parseIso8601Duration(duration: string): number {
  const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/)
  if (!match) return 0
  const h = parseInt(match[1]?.replace("H", "") ?? "0", 10)
  const m = parseInt(match[2]?.replace("M", "") ?? "0", 10)
  const s = parseInt(match[3]?.replace("S", "") ?? "0", 10)
  return h * 3600 + m * 60 + s
}

function estimateRpm(
  medianViews: number,
  topViews: number,
  videoCount: number,
): { estimatedRpm: number; confidence: "High" | "Medium" | "Low" } {
  const breakoutRatio = topViews / Math.max(medianViews, 1)
  const quality = Math.min(medianViews / 10000, 1)
  const consistency = Math.min(videoCount / 15, 1)

  let rpm = 0
  if (breakoutRatio > 5) rpm = 4.5 + quality * 3 + consistency * 2
  else if (breakoutRatio > 2) rpm = 3.0 + quality * 2.5 + consistency * 1.5
  else rpm = 1.5 + quality * 1.5 + consistency * 1

  if (medianViews > 50000) rpm += 1.5
  else if (medianViews > 20000) rpm += 0.8
  else if (medianViews > 10000) rpm += 0.3

  let confidence: "High" | "Medium" | "Low" = "Low"
  if (videoCount >= 10 && breakoutRatio >= 2 && medianViews >= 15000) confidence = "High"
  else if (videoCount >= 5 && medianViews >= 5000) confidence = "Medium"

  return { estimatedRpm: Math.round(rpm * 10) / 10, confidence }
}

function parseChannelInput(input: string): { type: "id" | "handle" | "custom" | "user"; value: string } | null {
  const trimmed = input.trim()

  if (/^UC[\w-]{22}$/.test(trimmed)) return { type: "id", value: trimmed }

  const urlMatch = trimmed.match(
    /(?:https?:\/\/)?(?:www\.)?youtube\.com\/(?:channel\/(UC[\w-]{22})|@([\w.-]+)|c\/([\w-]+)|user\/([\w-]+))/,
  )
  if (urlMatch) {
    if (urlMatch[1]) return { type: "id", value: urlMatch[1] }
    if (urlMatch[2]) return { type: "handle", value: urlMatch[2] }
    if (urlMatch[3]) return { type: "custom", value: urlMatch[3] }
    if (urlMatch[4]) return { type: "user", value: urlMatch[4] }
  }

  if (/^@/.test(trimmed)) return { type: "handle", value: trimmed.slice(1) }

  return null
}

async function resolveChannelId(parsed: { type: string; value: string }): Promise<string> {
  if (parsed.type === "id") return parsed.value

  if (parsed.type === "handle") {
    const data = await youtubeFetch<{ items: { id: string }[] }>("/channels", {
      part: "id",
      forHandle: `@${parsed.value}`,
    })
    if (!data.items?.length) throw new Error(`Channel @${parsed.value} not found`)
    return data.items[0].id
  }

  const data = await youtubeFetch<{
    items: { id: { channelId: string }; snippet: { channelId: string } }[]
  }>("/search", {
    part: "snippet",
    type: "channel",
    q: parsed.value,
    maxResults: "1",
  })
  if (!data.items?.length) throw new Error(`Channel "${parsed.value}" not found`)
  return data.items[0].id.channelId || data.items[0].snippet.channelId
}

export async function getChannelByUrl(input: string): Promise<ChannelImportResult> {
  const parsed = parseChannelInput(input)
  if (!parsed) throw new Error("Invalid YouTube channel URL. Use format: https://youtube.com/@handle or channel ID")

  const channelId = await resolveChannelId(parsed)

  const channelData = await youtubeFetch<{
    items: {
      id: string
      snippet: { title: string; description: string; publishedAt: string; thumbnails: { default?: { url: string } }; country?: string }
      statistics: { subscriberCount: string; videoCount: string; viewCount: string }
    }[]
  }>("/channels", {
    part: "snippet,statistics",
    id: channelId,
  })

  if (!channelData.items?.length) throw new Error("Channel not found")
  const raw = channelData.items[0]
  const videoCount = parseInt(raw.statistics.videoCount, 10)

  const videosResult = await youtubeFetch<{
    items: { id: { videoId: string }; snippet: { title: string; publishedAt: string } }[]
  }>("/search", {
    part: "snippet",
    channelId,
    maxResults: "50",
    order: "viewCount",
    type: "video",
  })

  const videoIds = (videosResult.items ?? []).map((i) => i.id.videoId).filter(Boolean)
  if (videoIds.length === 0) throw new Error("No videos found for this channel")

  const statsResult = await youtubeFetch<{
    items: {
      id: string
      snippet: { title: string; publishedAt: string }
      statistics: { viewCount: string; likeCount: string; commentCount: string }
      contentDetails: { duration: string }
    }[]
  }>("/videos", {
    part: "snippet,statistics,contentDetails",
    id: videoIds.join(","),
  })

  const videos: YouTubeVideoItem[] = (statsResult.items ?? [])
    .map((v) => ({
      id: v.id,
      title: v.snippet.title,
      publishedAt: v.snippet.publishedAt,
      viewCount: parseInt(v.statistics.viewCount ?? "0", 10),
      likeCount: parseInt(v.statistics.likeCount ?? "0", 10),
      commentCount: parseInt(v.statistics.commentCount ?? "0", 10),
      duration: v.contentDetails.duration,
    }))
    .sort((a, b) => b.viewCount - a.viewCount)

  const topVideo = videos[0]
  const medianViews = videos.length > 1
    ? videos[Math.floor(videos.length / 2)].viewCount
    : topVideo.viewCount

  const { estimatedRpm, confidence } = estimateRpm(medianViews, topVideo.viewCount, videoCount)

  return {
    channel: {
      id: raw.id,
      title: raw.snippet.title,
      description: raw.snippet.description,
      publishedAt: raw.snippet.publishedAt,
      thumbnail: raw.snippet.thumbnails?.default?.url ?? "",
      subscriberCount: parseInt(raw.statistics.subscriberCount ?? "0", 10),
      videoCount,
      viewCount: parseInt(raw.statistics.viewCount ?? "0", 10),
      country: raw.snippet.country,
    },
    topVideo,
    allVideos: videos,
    medianViews,
    estimatedRpm,
    rpmConfidence: confidence,
  }
}

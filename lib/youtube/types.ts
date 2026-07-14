export type YouTubeChannelItem = {
  id: string
  title: string
  description: string
  publishedAt: string
  thumbnail: string
  subscriberCount: number
  videoCount: number
  viewCount: number
  country?: string
}

export type YouTubeVideoItem = {
  id: string
  title: string
  publishedAt: string
  viewCount: number
  likeCount: number
  commentCount: number
  duration: string
}

export type ChannelImportResult = {
  channel: YouTubeChannelItem
  topVideo: YouTubeVideoItem
  allVideos: YouTubeVideoItem[]
  medianViews: number
  estimatedRpm: number
  rpmConfidence: "High" | "Medium" | "Low"
}

export type ImportResponse = {
  result: ChannelImportResult | null
  error?: string
}

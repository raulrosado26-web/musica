// Búsqueda en YouTube Data API v3. La API key vive en los secrets de Supabase
// (YOUTUBE_API_KEY) y nunca llega al navegador. Las respuestas se guardan en
// caché para no gastar cuota: search.list cuesta 100 unidades de 10,000 diarias.
//
//   { q, type: 'songs' | 'albums' | 'playlists' }  → { results }
//   { playlistId }                                  → { tracks }
import { allow, clientIp, db, json, serve } from '../_shared/http.ts'
import { cleanChannel, decode, isoDuration, splitTitle } from './parse.ts'

const API = 'https://www.googleapis.com/youtube/v3'
const SEARCH_TTL_H = 24
const PLAYLIST_TTL_H = 6

type Track = { videoId: string; title: string; artist: string; album?: string; durationSec?: number }
type SearchResult =
  | { kind: 'video'; track: Track }
  | { kind: 'playlist'; playlistId: string; title: string; channel: string; thumbnail: string; isAlbum: boolean }

class QuotaError extends Error {}

async function yt(path: string, params: Record<string, string>) {
  const key = Deno.env.get('YOUTUBE_API_KEY')
  if (!key) throw new Error('Falta el secret YOUTUBE_API_KEY')
  const url = new URL(`${API}/${path}`)
  for (const [k, v] of Object.entries({ ...params, key })) url.searchParams.set(k, v)
  const res = await fetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const reason = body?.error?.errors?.[0]?.reason
    if (res.status === 403 && (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded')) throw new QuotaError()
    throw new Error(`YouTube ${res.status}: ${reason ?? 'error'}`)
  }
  return res.json()
}

type VideoInfo = { duration?: number; embeddable: boolean }

async function videoInfo(ids: string[]): Promise<Map<string, VideoInfo>> {
  const map = new Map<string, VideoInfo>()
  if (!ids.length) return map
  const r = await yt('videos', { part: 'contentDetails,status', id: ids.join(','), maxResults: '50' }) // 1 unidad
  for (const v of r.items ?? []) {
    map.set(v.id, { duration: isoDuration(v.contentDetails?.duration), embeddable: v.status?.embeddable !== false && v.status?.privacyStatus !== 'private' })
  }
  return map
}

// ── Consultas ─────────────────────────────────────────────────────────
async function searchSongs(q: string): Promise<SearchResult[]> {
  const r = await yt('search', {
    part: 'snippet',
    type: 'video',
    q,
    maxResults: '20',
    videoEmbeddable: 'true',
    videoSyndicated: 'true',
    regionCode: 'MX',
    safeSearch: 'none',
  })
  const items = (r.items ?? []).filter((i: any) => i.id?.videoId)
  const info = await videoInfo(items.map((i: any) => i.id.videoId))
  return items
    .filter((i: any) => info.get(i.id.videoId)?.embeddable !== false)
    .map((i: any) => {
      const { title, artist } = splitTitle(i.snippet.title, i.snippet.channelTitle)
      return { kind: 'video', track: { videoId: i.id.videoId, title, artist, durationSec: info.get(i.id.videoId)?.duration } }
    })
}

async function searchPlaylists(q: string, isAlbum: boolean): Promise<SearchResult[]> {
  // YouTube no tiene "álbumes" en su API: se buscan playlists con "album".
  const r = await yt('search', { part: 'snippet', type: 'playlist', q: isAlbum ? `${q} album` : q, maxResults: '15', regionCode: 'MX' })
  return (r.items ?? [])
    .filter((i: any) => i.id?.playlistId)
    .map((i: any) => ({
      kind: 'playlist',
      playlistId: i.id.playlistId,
      title: decode(i.snippet.title),
      channel: cleanChannel(decode(i.snippet.channelTitle ?? '')),
      thumbnail: i.snippet.thumbnails?.high?.url ?? i.snippet.thumbnails?.medium?.url ?? i.snippet.thumbnails?.default?.url ?? '',
      isAlbum,
    }))
}

async function playlistTracks(playlistId: string): Promise<Track[]> {
  const r = await yt('playlistItems', { part: 'snippet,contentDetails', playlistId, maxResults: '50' }) // 1 unidad
  const items = (r.items ?? []).filter((i: any) => {
    const t = i.snippet?.title
    return i.contentDetails?.videoId && t !== 'Private video' && t !== 'Deleted video'
  })
  const info = await videoInfo(items.map((i: any) => i.contentDetails.videoId))
  return items
    .filter((i: any) => info.get(i.contentDetails.videoId)?.embeddable)
    .map((i: any) => {
      const owner = i.snippet.videoOwnerChannelTitle ?? i.snippet.channelTitle ?? ''
      const { title, artist } = splitTitle(i.snippet.title, owner)
      return { videoId: i.contentDetails.videoId, title, artist, durationSec: info.get(i.contentDetails.videoId)?.duration }
    })
}

// ── Caché ─────────────────────────────────────────────────────────────
async function cached<T>(key: string, ttlHours: number, load: () => Promise<T>): Promise<T> {
  const { data } = await db().from('search_cache').select('payload, created_at').eq('key', key).maybeSingle()
  if (data && Date.now() - Date.parse(data.created_at) < ttlHours * 3_600_000) return data.payload as T
  const payload = await load()
  await db().from('search_cache').upsert({ key, payload, created_at: new Date().toISOString() })
  return payload
}

serve(async (body, req) => {
  const ip = clientIp(req)
  if (!(await allow(`search:${ip}`, 60, 30))) return json({ error: 'rate_limited' }, 429)

  try {
    if (typeof body.playlistId === 'string') {
      const id = body.playlistId.trim()
      if (!/^[\w-]{10,64}$/.test(id)) return json({ error: 'bad_request' }, 400)
      const tracks = await cached(`v1:pl:${id}`, PLAYLIST_TTL_H, () => playlistTracks(id))
      return json({ tracks })
    }

    const q = String(body.q ?? '').replace(/\s+/g, ' ').trim().slice(0, 100)
    const type = body.type === 'albums' || body.type === 'playlists' ? body.type : 'songs'
    if (!q) return json({ results: [] })
    const key = `v1:${type}:${q.toLowerCase()}`
    const results = await cached(key, SEARCH_TTL_H, () => (type === 'songs' ? searchSongs(q) : searchPlaylists(q, type === 'albums')))
    return json({ results })
  } catch (e) {
    if (e instanceof QuotaError) return json({ error: 'quota' }, 503)
    throw e
  }
})

import type { SearchResult, Track } from '../protocol'

/**
 * Canciones de ejemplo (NoCopyrightSounds permite insertar sus videos).
 * Se usan en el modo demo y en el botón "Probar con canciones de ejemplo".
 */
export const DEMO_TRACKS: Track[] = [
  { videoId: 'bM7SZ5SBzyY', title: 'Fade', artist: 'Alan Walker', album: 'NCS Release', durationSec: 264 },
  { videoId: 'K4DyBUG242c', title: 'On & On (feat. Daniel Levi)', artist: 'Cartoon', album: 'NCS Release', durationSec: 208 },
  { videoId: '3nQNiWdeH2Q', title: 'Heroes Tonight (feat. Johnning)', artist: 'Janji', album: 'NCS Release', durationSec: 208 },
  { videoId: 'jK2aIUmmdP4', title: 'My Heart', artist: 'Different Heaven & EH!DE', album: 'NCS Release', durationSec: 268 },
  { videoId: 'TW9d8vYrVFQ', title: 'Sky High', artist: 'Elektronomia', album: 'NCS Release', durationSec: 239 },
  { videoId: 'J2X5mJ3HDYE', title: 'Invincible', artist: 'DEAF KEV', album: 'NCS Release', durationSec: 274 },
  { videoId: 'S19UcWdOA-I', title: 'Fearless pt.II (feat. Chris Linton)', artist: 'Lost Sky', album: 'NCS Release', durationSec: 194 },
  { videoId: 'x_OwcYTNbHs', title: 'Firefly', artist: 'Jim Yosef', album: 'NCS Release', durationSec: 255 },
]

export const DEMO_STARTER = DEMO_TRACKS.slice(0, 3)

export const DEMO_PLAYLIST_ID = 'demo-ncs'

export function demoSearch(q: string, type: 'songs' | 'albums' | 'playlists'): SearchResult[] {
  const needle = q.trim().toLowerCase()
  if (type !== 'songs') {
    return [
      {
        kind: 'playlist',
        playlistId: DEMO_PLAYLIST_ID,
        title: type === 'albums' ? 'NCS: Lo mejor (álbum de ejemplo)' : 'Playlist de ejemplo',
        channel: 'NoCopyrightSounds',
        thumbnail: `https://i.ytimg.com/vi/${DEMO_TRACKS[0].videoId}/hqdefault.jpg`,
        isAlbum: type === 'albums',
      },
    ]
  }
  const hits = DEMO_TRACKS.filter((t) => `${t.title} ${t.artist}`.toLowerCase().includes(needle))
  // En el demo, cualquier búsqueda sin coincidencias devuelve todo para poder probar.
  return (hits.length ? hits : DEMO_TRACKS).map((track) => ({ kind: 'video', track }))
}

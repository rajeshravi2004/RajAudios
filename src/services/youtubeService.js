/**
 * youtubeService.js — Central YouTube API service
 * 
 * All API calls go through the Electron IPC bridge (window.electronAPI.youtube)
 * The API key lives ONLY in the Electron main process.
 * 
 * In browser environments, calls use the same-origin Vercel API route so API
 * keys remain server-side.
 */

import { cacheStorage } from '../utils/storage.js'
import { getBestThumbnail, parseISO8601Duration, decodeHtml } from '../utils/formatters.js'
import { getSessionApiKey } from './sessionApiKey.js'

// ─── IPC bridge / fallback ─────────────────────────────────────────────────────
const isElectron = () => typeof window !== 'undefined' && !!window.electronAPI?.youtube

const ytapi = {
  search: (params) => {
    const fullParams = { part: 'snippet', ...params }
    if (isElectron() && !getSessionApiKey()) return window.electronAPI.youtube.search(fullParams)
    return browserFetch('search', fullParams)
  },
  getVideos: (params) => {
    const idVal = Array.isArray(params?.ids) ? params.ids.join(',') : (params?.id || params?.ids || '')
    const fullParams = { part: 'snippet,contentDetails,statistics,status', ...params, id: idVal }
    delete fullParams.ids
    if (isElectron() && !getSessionApiKey()) return window.electronAPI.youtube.getVideos(fullParams)
    return browserFetch('videos', fullParams)
  },
  getPlaylistItems: (params) => {
    const fullParams = { part: 'snippet,contentDetails', ...params }
    if (isElectron() && !getSessionApiKey()) return window.electronAPI.youtube.getPlaylistItems(fullParams)
    return browserFetch('playlistItems', fullParams)
  },
  getPlaylists: (params) => {
    const idVal = Array.isArray(params?.ids) ? params.ids.join(',') : (params?.id || params?.ids || '')
    const fullParams = { part: 'snippet,contentDetails', ...params, id: idVal }
    delete fullParams.ids
    if (isElectron() && !getSessionApiKey()) return window.electronAPI.youtube.getPlaylists(fullParams)
    return browserFetch('playlists', fullParams)
  },
  searchPlaylists: (params) => {
    const fullParams = { part: 'snippet', type: 'playlist', ...params }
    if (isElectron() && !getSessionApiKey()) return window.electronAPI.youtube.searchPlaylists(fullParams)
    return browserFetch('search', fullParams)
  },
  getChannels: (params) => {
    const idVal = Array.isArray(params?.ids) ? params.ids.join(',') : (params?.id || params?.ids || '')
    const fullParams = { part: 'snippet,statistics', ...params, id: idVal }
    delete fullParams.ids
    if (isElectron() && !getSessionApiKey()) return window.electronAPI.youtube.getChannels(fullParams)
    return browserFetch('channels', fullParams)
  },
  getTrending: (params) => {
    const fullParams = { part: 'snippet,contentDetails,statistics,status', chart: 'mostPopular', ...params }
    if (isElectron() && !getSessionApiKey()) return window.electronAPI.youtube.getTrending(fullParams)
    return browserFetch('videos', fullParams)
  },
}

const browserFetch = async (endpoint, params) => {
  const personalApiKey = getSessionApiKey()
  const url = personalApiKey
    ? new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`)
    : new URL('/api/youtube', window.location.origin)
  if (!personalApiKey) url.searchParams.set('endpoint', endpoint)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
  }

  try {
    const response = await fetch(url, personalApiKey
      ? { headers: { 'x-goog-api-key': personalApiKey } }
      : undefined)
    const data = await response.json()
    if (response.ok) return data
    const reason = data?.error?.errors?.[0]?.reason
    if (response.status === 403 && ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded'].includes(reason)) {
      return { error: 'QUOTA_EXCEEDED', message: 'This YouTube API key has reached its quota.' }
    }
    return { error: 'API_ERROR', message: data?.error?.message || `YouTube returned HTTP ${response.status}.` }
  } catch (error) {
    return { error: 'NETWORK_ERROR', message: error.message }
  }
}

// ─── Error checking ────────────────────────────────────────────────────────────
export const isAPIError = (data) => !!(data?.error)

export const getErrorMessage = (data) => {
  if (!data?.error) return null
  switch (data.error) {
    case 'NO_API_KEY': return 'YouTube API key not configured.'
    case 'QUOTA_EXCEEDED': return 'YouTube API quota exceeded on all keys. Please try again tomorrow.'
    case 'NETWORK_ERROR': return 'No internet connection. Check your network.'
    case 'BAD_REQUEST': return `API error: ${data.message}`
    default: return data.message || 'An unexpected error occurred.'
  }
}

// ─── Track normalizer ──────────────────────────────────────────────────────────
// Converts raw YouTube API items into a consistent track shape

export const normalizeVideoItem = (item, sourcePlaylistId = null) => {
  if (!item) return null

  const snippet = item.snippet || {}
  const stats = item.statistics || {}
  const contentDetails = item.contentDetails || {}

  // Handle different item shapes (search result vs video vs playlistItem)
  const rawId = item.id || item.videoId || snippet.resourceId?.videoId || item.contentDetails?.videoId
  const videoId = typeof rawId === 'string' ? rawId : (rawId?.videoId || rawId?.playlistId || '')

  const rawTitle = snippet.title || item.title || ''
  const rawChannel = snippet.channelTitle || snippet.videoOwnerChannelTitle || item.channel || item.channelTitle || ''

  const resolvedTitle = decodeHtml(rawTitle) || (videoId ? `Track ${videoId}` : 'Unknown Title')
  const resolvedChannel = decodeHtml(rawChannel) || 'Unknown Artist'

  // Guarantee thumbnail: snippet -> custom -> fallback to YouTube CDN url
  const ytFallbackThumb = videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : ''
  const ytFallbackThumbHigh = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : ''

  const resolvedThumbnail = getBestThumbnail(snippet.thumbnails, 'medium') 
    || item.thumbnail 
    || item.thumbnailHigh 
    || ytFallbackThumb

  const resolvedThumbnailHigh = getBestThumbnail(snippet.thumbnails, 'high') 
    || item.thumbnailHigh 
    || item.thumbnail 
    || ytFallbackThumbHigh

  const durationSec = item.durationSec 
    || (contentDetails.duration ? parseISO8601Duration(contentDetails.duration) : 0)
    || item.duration 
    || 0

  return {
    id: videoId,
    title: resolvedTitle,
    channel: resolvedChannel,
    channelId: snippet.channelId || snippet.videoOwnerChannelId || item.channelId || '',
    thumbnail: resolvedThumbnail,
    thumbnailHigh: resolvedThumbnailHigh,
    publishedAt: snippet.publishedAt || item.publishedAt || '',
    description: snippet.description || item.description || '',
    viewCount: stats.viewCount || item.viewCount || '0',
    likeCount: stats.likeCount || item.likeCount || '0',
    durationSec,
    duration: durationSec, // alias
    playlistId: sourcePlaylistId || item.playlistId || null,
    isLive: snippet.liveBroadcastContent === 'live' || item.isLive || false,
    embeddable: item.status?.embeddable ?? item.embeddable ?? null,
    language: String(snippet.defaultAudioLanguage || snippet.defaultLanguage || item.language || '').toLowerCase(),
  }
}

export const normalizePlaylistItem = (item) => {
  if (!item) return null
  const snippet = item.snippet || {}
  const contentDetails = item.contentDetails || {}
  const videoId = snippet.resourceId?.videoId || contentDetails.videoId || (typeof item.id === 'string' && item.id.length === 11 ? item.id : (item.id?.videoId || item.id))

  return normalizeVideoItem({
    ...item,
    id: videoId,
  }, snippet.playlistId)
}

export const normalizePlaylist = (item) => {
  if (!item) return null

  const snippet = item.snippet || {}
  const contentDetails = item.contentDetails || {}
  const rawId = item.id || item.playlistId
  const id = typeof rawId === 'string' ? rawId : (rawId?.playlistId || rawId?.id || '')

  const rawTitle = snippet.title || item.title || ''
  const rawChannel = snippet.channelTitle || item.channel || ''

  return {
    id,
    title: decodeHtml(rawTitle) || 'Untitled Playlist',
    channel: decodeHtml(rawChannel) || '',
    channelId: snippet.channelId || item.channelId || '',
    thumbnail: getBestThumbnail(snippet.thumbnails, 'medium') || item.thumbnail || item.thumbnailHigh || '',
    thumbnailHigh: getBestThumbnail(snippet.thumbnails, 'high') || item.thumbnailHigh || item.thumbnail || '',
    itemCount: contentDetails.itemCount || item.itemCount || 0,
    publishedAt: snippet.publishedAt || item.publishedAt || '',
    description: snippet.description || item.description || '',
  }
}

// ─── In-flight request deduplication ──────────────────────────────────────────
const pendingRequests = new Map()
const normalizedQuery = query => String(query || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US')

const deduplicatedRequest = async (cacheKey, cacheType, fetcher) => {
  // Check cache first
  const cached = await cacheStorage.get(cacheKey, cacheType)
  if (cached && !isAPIError(cached) && Array.isArray(cached.items) && cached.items.length > 0) {
    return { data: cached, fromCache: true }
  }

  // Deduplicate concurrent identical requests
  if (pendingRequests.has(cacheKey)) {
    return pendingRequests.get(cacheKey)
  }

  const promise = fetcher().then(async (result) => {
    pendingRequests.delete(cacheKey)
    if (!isAPIError(result) && Array.isArray(result?.items) && result.items.length > 0) {
      await cacheStorage.set(cacheKey, result)
    }
    return { data: result, fromCache: false }
  }).catch((e) => {
    pendingRequests.delete(cacheKey)
    throw e
  })

  pendingRequests.set(cacheKey, promise)
  return promise
}

// ─── Public API ────────────────────────────────────────────────────────────────

/**
 * Search for videos (music-optimized)
 */
export const searchVideos = async ({ q, maxResults = 20, pageToken, regionCode }) => {
  const query = normalizedQuery(q)
  const cacheKey = `search_v:${query}:${maxResults}:${pageToken || ''}:${regionCode || ''}`
  const { data } = await deduplicatedRequest(cacheKey, 'search', () =>
    ytapi.search({ q: query, type: 'video', maxResults, pageToken, videoCategoryId: '10', regionCode })
  )
  if (isAPIError(data)) return { error: getErrorMessage(data), items: [], nextPageToken: null }
  
  const basicItems = (data.items || []).map(item => normalizeVideoItem(item)).filter(Boolean)
  const enrichedItems = await enrichTracks(basicItems)

  return {
    items: enrichedItems.filter(item => item.embeddable !== false),
    nextPageToken: data.nextPageToken || null,
    totalResults: data.pageInfo?.totalResults || 0,
  }
}

/**
 * Get full video details (with duration, stats, titles) for given IDs
 */
export const getVideoDetails = async (ids) => {
  if (!ids || ids.length === 0) return []
  const idList = Array.isArray(ids) ? ids.slice(0, 50) : [ids]
  // Versioned so older cached responses without status/duration are not reused.
  const cacheKey = `videos:v2:${idList.sort().join(',')}`
  
  const { data } = await deduplicatedRequest(cacheKey, 'video', () =>
    ytapi.getVideos({ id: idList.join(','), part: 'snippet,contentDetails,statistics,status' })
  )
  if (isAPIError(data)) return []
  return (data.items || []).map(normalizeVideoItem)
}

/**
 * Enrich tracks that are missing metadata with real titles and artists
 */
export const enrichTracks = async (tracks) => {
  if (!tracks || !Array.isArray(tracks) || tracks.length === 0) return []
  
  const normalized = tracks.map(t => {
    if (typeof t === 'string') return { id: t }
    const normalizedTrack = normalizeVideoItem(t)
    return normalizedTrack ? { ...t, ...normalizedTrack } : { ...t, id: t?.id }
  }).filter(t => t?.id)

  const missingIds = normalized
    .filter(t => (
      !t.title
      || t.title.startsWith('Track ')
      || t.channel === 'Unknown Artist'
      || !t.thumbnail
      || !t.durationSec
      || t.embeddable == null
    ))
    .map(t => t.id)

  if (missingIds.length === 0) return normalized

  try {
    const uniqueIds = [...new Set(missingIds)]
    const batches = []
    for (let index = 0; index < uniqueIds.length; index += 50) {
      batches.push(uniqueIds.slice(index, index + 50))
    }
    const details = (await Promise.all(batches.map(batch => getVideoDetails(batch)))).flat()
    const detailMap = new Map(details.map(d => [d.id, d]))

    return normalized.map(t => {
      const detail = detailMap.get(t.id)
      if (detail) {
        return {
          ...t,
          title: detail.title || t.title,
          channel: detail.channel || t.channel,
          thumbnail: detail.thumbnail || t.thumbnail,
          thumbnailHigh: detail.thumbnailHigh || t.thumbnailHigh,
          durationSec: detail.durationSec || t.durationSec || 0,
          duration: detail.durationSec || t.duration || 0,
          viewCount: detail.viewCount || t.viewCount || '0',
          likeCount: detail.likeCount || t.likeCount || '0',
          embeddable: detail.embeddable,
        }
      }
      return t
    })
  } catch (e) {
    console.warn('enrichTracks error:', e)
    return normalized
  }
}

/**
 * Search for playlists
 */
export const searchPlaylists = async ({ q, maxResults = 20, pageToken, regionCode }) => {
  const query = normalizedQuery(q)
  const cacheKey = `search_p:${query}:${maxResults}:${pageToken || ''}:${regionCode || ''}`
  const { data } = await deduplicatedRequest(cacheKey, 'search', () =>
    ytapi.searchPlaylists({ q: query, maxResults, pageToken, regionCode })
  )
  if (isAPIError(data)) return { error: getErrorMessage(data), items: [], nextPageToken: null }
  
  return {
    items: (data.items || []).map(normalizePlaylist),
    nextPageToken: data.nextPageToken || null,
  }
}

/**
 * Get playlist details by IDs
 */
export const getPlaylists = async (ids) => {
  if (!ids?.length) return []
  const idList = Array.isArray(ids) ? ids : [ids]
  const cacheKey = `playlists:${idList.sort().join(',')}`
  
  const { data } = await deduplicatedRequest(cacheKey, 'playlist', () =>
    ytapi.getPlaylists({ id: idList.join(',') })
  )
  if (isAPIError(data)) return []
  return (data.items || []).map(normalizePlaylist)
}

/**
 * Get tracks in a playlist (with full video details for duration)
 */
export const getPlaylistTracks = async (playlistId, maxResults = 50, pageToken) => {
  const cacheKey = `playlist_items:${playlistId}:${maxResults}:${pageToken || ''}`
  const { data } = await deduplicatedRequest(cacheKey, 'playlist', () =>
    ytapi.getPlaylistItems({ playlistId, maxResults, pageToken })
  )
  if (isAPIError(data)) return { error: getErrorMessage(data), tracks: [], nextPageToken: null }
  
  const basicTracks = (data.items || [])
    .map(normalizePlaylistItem)
    .filter(Boolean)
    .filter(t => t.id && t.title !== 'Deleted video' && t.title !== 'Private video')

  // Enrich with duration/stats by fetching full video details
  if (basicTracks.length > 0) {
    const ids = basicTracks.map(t => t.id).filter(Boolean)
    try {
      const details = await getVideoDetails(ids)
      const detailMap = new Map(details.map(d => [d.id, d]))
      basicTracks.forEach(track => {
        const detail = detailMap.get(track.id)
        if (detail) {
          if (detail.title && (!track.title || track.title.startsWith('Track '))) track.title = detail.title
          if (detail.channel && (!track.channel || track.channel === 'Unknown Artist')) track.channel = detail.channel
          if (detail.thumbnail) track.thumbnail = detail.thumbnail
          track.durationSec = detail.durationSec
          track.duration = detail.durationSec
          track.viewCount = detail.viewCount
          track.likeCount = detail.likeCount
          track.embeddable = detail.embeddable
        }
      })
    } catch { /* non-fatal — continue without duration */ }
  }

  return {
    tracks: basicTracks.filter(track => track.embeddable !== false),
    nextPageToken: data.nextPageToken || null,
  }
}

/**
 * Get trending music videos
 */
export const getTrendingMusic = async ({ regionCode = 'IN', maxResults = 50, pageToken } = {}) => {
  const cacheKey = `trending:v2:${regionCode}:${maxResults}:${pageToken || ''}`
  const { data } = await deduplicatedRequest(cacheKey, 'trending', () =>
    ytapi.getTrending({ regionCode, videoCategoryId: '10', maxResults, pageToken })
  )
  if (isAPIError(data)) return { error: getErrorMessage(data), items: [], nextPageToken: null }
  
  return {
    items: (data.items || []).map(normalizeVideoItem).filter(item => item?.embeddable !== false),
    nextPageToken: data.nextPageToken || null,
  }
}

/**
 * Search for content matching a query. Playlist lookup is opt-in so callers do
 * not silently spend a second search.list request.
 */
export const universalSearch = async ({ q, maxResults = 10, regionCode, includePlaylists = false }) => {
  const videoResults = await Promise.resolve(searchVideos({ q: `${q} music`, maxResults, regionCode }))
    .then(value => ({ status: 'fulfilled', value }))
    .catch(reason => ({ status: 'rejected', reason }))
  const playlistResults = includePlaylists
    ? await Promise.resolve(searchPlaylists({ q: `${q} music`, maxResults: 5, regionCode }))
      .then(value => ({ status: 'fulfilled', value }))
      .catch(reason => ({ status: 'rejected', reason }))
    : { status: 'fulfilled', value: { items: [], error: null } }

  return {
    videos: videoResults.status === 'fulfilled' ? videoResults.value.items : [],
    playlists: playlistResults.status === 'fulfilled' ? playlistResults.value.items : [],
    videoError: videoResults.status === 'rejected' ? videoResults.reason : 
                (videoResults.value?.error || null),
    playlistError: playlistResults.status === 'rejected' ? playlistResults.reason :
                   (playlistResults.value?.error || null),
  }
}

/**
 * Get channel info
 */
export const getChannelInfo = async (channelIds) => {
  const ids = Array.isArray(channelIds) ? channelIds : [channelIds]
  const cacheKey = `channels:${ids.sort().join(',')}`
  
  const { data } = await deduplicatedRequest(cacheKey, 'channel', () =>
    ytapi.getChannels({ ids })
  )
  if (isAPIError(data)) return []
  return data.items || []
}

/**
 * Find related content for a track (by artist/channel name)
 */
export const getRelatedContent = async (track, maxResults = 20) => {
  const artistName = track.channel?.replace(/ - Topic$/, '') || ''
  if (!artistName) return { items: [] }
  return searchVideos({ q: `${artistName} official audio`, maxResults })
}

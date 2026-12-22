/**
 * PlayerBar.jsx — Bottom player bar
 * 
 * Three columns:
 *  Left: track info + like
 *  Center: controls + progress
 *  Right: volume + queue toggle
 */

import { useState, useCallback, useMemo } from 'react'
import { AddToPlaylistButton } from '../library/PlaylistActions.jsx'
import {
  PlayIcon,
  PauseIcon,
  ForwardIcon,
  BackwardIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  ArrowsRightLeftIcon,
  ArrowPathIcon,
  QueueListIcon,
  VideoCameraIcon,
  MusicalNoteIcon,
} from '@heroicons/react/24/solid'
import { HeartIcon } from '@heroicons/react/24/outline'
import { HeartIcon as HeartSolid } from '@heroicons/react/24/solid'
import { usePlayer } from '../../stores/playerStore.jsx'
import { useLibrary } from '../../stores/libraryStore.jsx'
import { formatDuration } from '../../utils/formatters.js'

const WAVE_BARS = 56

/** Deterministic pseudo-waveform per track id, so each song keeps its own shape. */
function buildWave(seedStr = '') {
  let x = 7
  for (let i = 0; i < seedStr.length; i++) x = (x * 31 + seedStr.charCodeAt(i)) % 233280
  return Array.from({ length: WAVE_BARS }, (_, i) => {
    x = (x * 9301 + 49297) % 233280
    const r = x / 233280
    return 18 + Math.round((Math.sin(i / 3.1) * 0.5 + 0.5) * 55 * (0.45 + r * 0.55))
  })
}

export function PlayerBar({ onToggleQueue, showQueue }) {
  const {
    currentTrack,
    isPlaying,
    isLoading,
    shuffle,
    repeat,
    volume,
    progress,
    currentTime,
    duration,
    error,
    mediaMode,
    toggleMediaMode,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    setVolume,
    toggleShuffle,
    toggleRepeat,
    clearError,
  } = usePlayer()

  const { isFavorite, toggleFavorite } = useLibrary()
  const [prevVolume, setPrevVolume] = useState(0.8)
  const [imgError, setImgError] = useState(false)

  const isFav = currentTrack ? isFavorite(currentTrack.id) : false
  const wave = useMemo(() => buildWave(currentTrack?.id), [currentTrack?.id])

  const handleProgressClick = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const percent = ((e.clientX - rect.left) / rect.width) * 100
    seekTo(Math.max(0, Math.min(100, percent)))
  }, [seekTo])

  const handleMuteToggle = () => {
    if (volume > 0) {
      setPrevVolume(volume)
      setVolume(0)
    } else {
      setVolume(prevVolume || 0.8)
    }
  }

  const repeatIcon = () => {
    if (repeat === 'one') {
      return (
        <div className="relative">
          <ArrowPathIcon className="h-4 w-4" />
          <span className="absolute -top-1.5 -right-1.5 text-[9px] font-bold leading-none"
            style={{ color: 'var(--accent-bright)' }}>1</span>
        </div>
      )
    }
    return <ArrowPathIcon className="h-4 w-4" />
  }

  if (!currentTrack) {
    return (
      <div className="player-bar">
        <div className="flex-1" />
        <p className="mono text-xs" style={{ color: 'var(--text-muted)' }}>
          SELECT A TRACK TO START LISTENING
        </p>
        <div className="flex-1" />
      </div>
    )
  }

  return (
    <div className="player-bar">
      {/* ── Left: Track Info ─────────────────────────────────────────────── */}
      <div className="pb-left flex items-center gap-3 w-[260px] flex-shrink-0 min-w-0">
        <div className="relative flex-shrink-0">
          {!imgError ? (
            <img
              src={currentTrack.thumbnail}
              alt={currentTrack.title}
              className="w-14 h-14 object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-14 h-14 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--bg-card)' }}>
              <span className="text-2xl">🎵</span>
            </div>
          )}
          {isLoading && (
            <div className="absolute inset-0 rounded-lg flex items-center justify-center"
              style={{ background: 'rgba(9,9,15,0.6)' }}>
              <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin"
                style={{ borderColor: 'var(--accent-bright)', borderTopColor: 'transparent' }} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
            {currentTrack.title}
          </p>
          <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
            {currentTrack.channel?.replace(/ - Topic$/, '') || 'Unknown Artist'}
          </p>
        </div>

        <AddToPlaylistButton track={currentTrack} />
        <button
          onClick={() => toggleFavorite(currentTrack)}
          className="icon-btn flex-shrink-0"
          aria-label={isFav ? 'Unlike' : 'Like'}
          data-player-toggle
        >
          {isFav 
            ? <HeartSolid className="h-5 w-5" style={{ color: 'var(--accent)' }} />
            : <HeartIcon className="h-5 w-5" />
          }
        </button>
      </div>

      {/* ── Center: Controls + Progress ──────────────────────────────────── */}
      <div className="pb-center flex-1 flex flex-col items-center min-w-0 gap-2">
        {/* Error display */}
        {error && (
          <div className="text-xs px-3 py-1 rounded-full flex items-center gap-2"
            style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171' }}>
            <span>{error}</span>
            <button onClick={clearError} className="hover:opacity-70">×</button>
          </div>
        )}

        {/* Controls + waveform scrubber */}
        <div className="w-full flex items-center gap-3">
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={playPrevious} className="sq-btn" aria-label="Previous track" title="Previous (P)">
              <BackwardIcon className="h-4 w-4" />
            </button>
            <button
              onClick={togglePlayPause}
              className="sq-btn lg"
              aria-label={isPlaying ? 'Pause' : 'Play'}
              title="Play/Pause (Space)"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 rounded-full animate-spin"
                  style={{ borderColor: '#0a0a0a', borderTopColor: 'transparent' }} />
              ) : isPlaying ? (
                <PauseIcon className="h-5 w-5" />
              ) : (
                <PlayIcon className="h-5 w-5 ml-0.5" />
              )}
            </button>
            <button onClick={playNext} className="sq-btn" aria-label="Next track" title="Next (N)">
              <ForwardIcon className="h-4 w-4" />
            </button>
          </div>

          <span className="time-mono w-10 text-right flex-shrink-0">{formatDuration(currentTime)}</span>
          <div
            className="wave-scrub"
            onClick={handleProgressClick}
            role="slider"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            aria-label="Track progress"
          >
            {wave.map((h, i) => (
              <i key={i} className={(i / WAVE_BARS) * 100 < progress ? 'p' : ''} style={{ height: `${h}%` }} />
            ))}
          </div>
          <span className="time-mono w-10 flex-shrink-0">{formatDuration(duration)}</span>
        </div>
      </div>

      {/* ── Right: Mode Switcher + Volume + Queue ─────────────────────── */}
      <div className="pb-right flex items-center gap-2 flex-shrink-0 justify-end">
        {/* Song / Video mode toggle */}
        <div className="mode-seg" role="group" aria-label="Playback mode">
          <button
            className={mediaMode !== 'video' ? 'on' : ''}
            onClick={() => mediaMode === 'video' && toggleMediaMode()}
            title="Audio mode"
          >Song</button>
          <button
            className={mediaMode === 'video' ? 'on' : ''}
            onClick={() => mediaMode !== 'video' && toggleMediaMode()}
            title="Video mode"
            aria-label="Toggle Video Mode"
          >Video</button>
        </div>

        <button
          onClick={toggleShuffle}
          className={`sq-btn ${shuffle ? 'active' : ''}`}
          aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
          title="Shuffle"
        >
          <ArrowsRightLeftIcon className="h-4 w-4" />
        </button>
        <button
          onClick={toggleRepeat}
          className={`sq-btn ${repeat !== 'off' ? 'active' : ''}`}
          aria-label={`Repeat: ${repeat}`}
          title={`Repeat ${repeat} (R)`}
        >
          {repeatIcon()}
        </button>

        <button
          onClick={onToggleQueue}
          className={`sq-btn ${showQueue ? 'active' : ''}`}
          aria-label="Toggle queue"
          title="Queue (Q)"
        >
          <QueueListIcon className="h-4 w-4" />
        </button>

        <button
          onClick={handleMuteToggle}
          className="icon-btn flex-shrink-0"
          aria-label={volume === 0 ? 'Unmute' : 'Mute'}
          title="Mute (M)"
        >
          {volume === 0 
            ? <SpeakerXMarkIcon className="h-4 w-4" />
            : <SpeakerWaveIcon className="h-4 w-4" />
          }
        </button>

        <input
          type="range"
          min="0"
          max="1"
          step="0.02"
          value={volume}
          onChange={(e) => setVolume(parseFloat(e.target.value))}
          className="w-16 flex-shrink-0"
          aria-label="Volume"
          style={{
            background: `linear-gradient(to right, var(--accent-bright) ${volume * 100}%, rgba(255,255,255,0.15) ${volume * 100}%)`,
          }}
        />
      </div>
    </div>
  )
}

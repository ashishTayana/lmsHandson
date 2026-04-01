declare module '@clappr/player' {
  interface PlayerOptions {
    source: string
    parent: HTMLElement
    width?: string | number
    height?: string | number
    autoPlay?: boolean
    controls?: boolean
    playback?: {
      controls?: boolean
      playInline?: boolean
      recycleVideo?: boolean
    }
    mediacontrol?: {
      seekbar?: string
      buttons?: string
    }
  }

  interface PlayerEvents {
    on(event: string, callback: Function): void
    off(event: string, callback?: Function): void
  }

  interface Player extends PlayerEvents {
    constructor(options: PlayerOptions): Player
    destroy(): void
    getCurrentTime(): number
    getDuration(): number
    play(): void
    pause(): void
    seek(time: number): void
    setVolume(volume: number): void
    getVolume(): number
  }

  interface ClapprStatic {
    Player: {
      new (options: PlayerOptions): Player
    }
  }

  const Clappr: ClapprStatic
  export default Clappr
}
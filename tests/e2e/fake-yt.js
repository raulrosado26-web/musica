// Simulación mínima de la IFrame Player API para pruebas sin acceso a YouTube.
(function () {
  const BAD = { K4DyBUG242c: 150 } // este video "no permite insertarse"
  function Player(el, opts) {
    const box = typeof el === 'string' ? document.getElementById(el) : el
    const iframe = document.createElement('div')
    iframe.setAttribute('data-fake-yt', '')
    iframe.style.cssText = 'width:100%;height:100%;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;font:600 16px sans-serif'
    iframe.textContent = 'YouTube (simulado)'
    box.replaceWith(iframe)
    let state = -1, t = 0, vol = 100, id = null, timer = null
    const ev = opts.events || {}
    const set = (s) => { state = s; window.__ytState = s; ev.onStateChange && ev.onStateChange({ data: s }) }
    const canPlay = () => navigator.userActivation ? navigator.userActivation.hasBeenActive : true
    const tick = () => { clearInterval(timer); timer = setInterval(() => { if (state === 1) { t += 0.25 * (window.__ytSpeed || 1); if (t >= 200) { clearInterval(timer); t = 200; set(0) } } }, 250) }
    const start = () => {
      if (BAD[id]) { const code = BAD[id]; setTimeout(() => ev.onError && ev.onError({ data: code }), 50); return }
      if (!canPlay()) { set(-1); return }
      set(3); setTimeout(() => { set(1); tick() }, 80)
    }
    const api = {
      loadVideoById(a) { id = a.videoId; t = a.startSeconds || 0; window.__ytVideo = id; start() },
      cueVideoById(a) { id = a.videoId; t = a.startSeconds || 0; window.__ytVideo = id; set(5) },
      playVideo() { if (id) { if (state === 0) t = 0; start() } },
      pauseVideo() { if (state === 1 || state === 3) set(2) },
      stopVideo() { set(5) },
      seekTo(s) { t = s },
      setVolume(v) { vol = v; window.__ytVolume = v },
      unMute() {},
      getCurrentTime() { return t },
      getDuration() { return id ? 200 : 0 },
      getPlayerState() { return state },
      getVideoData() { return { video_id: id } },
    }
    Object.assign(this, api)
    setTimeout(() => ev.onReady && ev.onReady({ target: this }), 30)
  }
  window.YT = { Player, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } }
  setTimeout(() => window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady(), 0)
})()

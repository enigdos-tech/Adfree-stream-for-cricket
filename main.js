const getLatestMetadata = async () => {
  try {
    const target = 'https://new.superover.top/hembedplayer/webcrice09/6/850/480';
    const proxy = 'https://api.allorigins.win/raw?url=';
    const response = await fetch(proxy + encodeURIComponent(target));
    const html = await response.text();

    const eaMatch = html.match(/ea = "([^"]*)"/);
    const pkMatch = html.match(/pk = "([^"]*)"/);
    const idMatch = html.match(/id=([0-9]*)/);

    if (eaMatch && pkMatch) {
      const ea = eaMatch[1] || "muc001.myturn1.top";
      const pkRaw = pkMatch[1];
      const pk = pkRaw.substring(0, 53) + pkRaw.substring(54);
      const id = idMatch ? idMatch[1] : "116730";
      console.log('Successfully fetched fresh metadata:', { ea, id });
      return { ea, pk, id };
    }
  } catch (e) {
    console.error('Failed to fetch fresh metadata, using defaults:', e);
  }

  // Fallback
  const ea = "plu002.myturn1.top";
  const pkRaw = "ad9cb720562a8950a94bb4b09173d6de5faa0a3c91e3e2052ec17F6e67a65992f61d50d0f0246f3e80fa276fd474b45ebed18f2f53d950d399d2a04c2875dbabe";
  const pk = pkRaw.substring(0, 53) + pkRaw.substring(54);
  return { ea, pk, id: "116730" };
};

const video = document.getElementById('video');
const playPauseBtn = document.getElementById('play-pause');
const muteBtn = document.getElementById('mute');
const volumeSlider = document.getElementById('volume-slider');
const fullscreenBtn = document.getElementById('fullscreen');
const loadingOverlay = document.getElementById('loading');
const loadingText = document.querySelector('.loading-text');

let hls = null;
let watchdogTimer = null;

const displayError = (msg) => {
  if (watchdogTimer) clearInterval(watchdogTimer);
  loadingOverlay.style.display = 'flex';
  loadingOverlay.style.opacity = '1';
  loadingText.innerHTML = `<span style="color: #ff4757">Error: ${msg}</span><br><br><button onclick="location.reload()" class="control-btn" style="width: auto; padding: 0 20px;">Retry</button>`;
};

async function initPlayer() {
  try {
    if (hls) hls.destroy();

    const { ea, pk, id } = await getLatestMetadata();
    const HLS_URL = `https://${ea}:8088/live/webcrice09/playlist.m3u8?id=${id}&pk=${pk}`;

    console.log('Connecting to HLS Source:', HLS_URL);
    loadingText.innerText = 'Synchronizing with live edge...';

    if (Hls.isSupported()) {
      hls = new Hls({
        debug: false,
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 90,
        liveSyncDurationCount: 5, // Increased for stability
        liveMaxLatencyDurationCount: 15,
        manifestLoadingMaxRetry: 20,
        manifestLoadingRetryDelay: 2000,
        levelLoadingMaxRetry: 20,
        fragLoadingMaxRetry: 20,
        fragLoadingRetryDelay: 1000,
      });

      hls.loadSource(HLS_URL);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, function () {
        console.log('Stream ready to play');
        video.play().catch(e => {
          loadingText.innerHTML = 'Ready.<br><button onclick="video.play()" class="control-btn" style="width: auto; padding: 0 20px; margin-top: 10px;">Click to Start</button>';
        });
        startWatchdog();
      });

      hls.on(Hls.Events.ERROR, function (event, data) {
        console.warn('HLS Event Error:', data.details);
        if (data.fatal) {
          console.error('Fatal HLS Error, attempting reboot...');
          initPlayer(); // Full reboot on fatal error
        }
      });

    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = HLS_URL;
      video.play();
    }
  } catch (e) {
    console.error('Initialization error:', e);
    displayError('Connection failed. Retrying in 5 seconds...');
    setTimeout(initPlayer, 5000);
  }
}

function startWatchdog() {
  if (watchdogTimer) clearInterval(watchdogTimer);
  let lastTime = 0;
  let stallCount = 0;

  watchdogTimer = setInterval(() => {
    if (!video.paused) {
      if (video.currentTime === lastTime) {
        stallCount++;
        console.log(`Watchdog: Possible stall detected (${stallCount})`);
        if (stallCount > 10) { // ~5 seconds of stalling
          console.log('Watchdog: Stream stuck. Refreshing tokens and reloading...');
          stallCount = 0;
          initPlayer();
        }
      } else {
        stallCount = 0;
      }
      lastTime = video.currentTime;
    }
  }, 500);
}

// Player Events
video.addEventListener('playing', () => {
  console.log('Video is now playing');
  loadingOverlay.style.opacity = '0';
  setTimeout(() => {
    loadingOverlay.style.display = 'none';
  }, 500);
  playPauseBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
});

video.addEventListener('waiting', () => {
  console.log('Video is buffering');
  loadingOverlay.style.display = 'flex';
  loadingOverlay.style.opacity = '1';
  loadingText.innerText = 'Buffering...';
});

video.addEventListener('pause', () => {
  playPauseBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
});

// Controls
playPauseBtn.addEventListener('click', () => {
  if (video.paused) {
    video.play();
  } else {
    video.pause();
  }
});

muteBtn.addEventListener('click', () => {
  video.muted = !video.muted;
  updateVolumeBtn();
});

volumeSlider.addEventListener('input', (e) => {
  video.volume = e.target.value;
  video.muted = video.volume === 0;
  updateVolumeBtn();
});

function updateVolumeBtn() {
  if (video.muted || video.volume === 0) {
    muteBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77zM3 9v6h4l5 5V4L7 9H3z"/></svg>';
  } else {
    muteBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
  }
}

fullscreenBtn.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.querySelector('.player-container').requestFullscreen();
  } else {
    document.exitFullscreen();
  }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    playPauseBtn.click();
  } else if (e.code === 'KeyM') {
    muteBtn.click();
  } else if (e.code === 'KeyF') {
    fullscreenBtn.click();
  }
});

initPlayer();

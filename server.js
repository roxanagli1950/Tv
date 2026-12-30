const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = process.env.PORT || 10000;
const VIDEO_URL = process.env.VIDEO_URL ||
  'https://livestream.saalbach.com/SaalbachTV/SaalbachTV_LiveStream.stream/playlist.m3u8';
const RADIO_URL = process.env.RADIO_URL ||
  'https://edge63.streamonkey.net/antsalzburg-live/stream/mp3';
const OUT = '/app/public/stream';
fs.mkdirSync(OUT, { recursive: true });

const args = [
  '-hide_banner', '-loglevel', 'warning',
  '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '10',
  '-i', VIDEO_URL,
  '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '10',
  '-i', RADIO_URL,
  '-map', '0:v:0', '-map', '1:a:0',
  '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency',
  '-pix_fmt', 'yuv420p', '-profile:v', 'main', '-level', '4.0',
  '-r', '25', '-g', '50', '-keyint_min', '50', '-sc_threshold', '0',
  '-b:v', '2500k', '-maxrate', '3000k', '-bufsize', '5000k',
  '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
  '-f', 'hls', '-hls_time', '4', '-hls_list_size', '8',
  '-hls_flags', 'delete_segments+append_list+independent_segments',
  '-hls_segment_filename', path.join(OUT, 'segment_%06d.ts'),
  path.join(OUT, 'live.m3u8')
];

let ffmpeg;
function startFFmpeg() {
  console.log('Starting combined Saalbach video + Antenne Salzburg audio.');
  ffmpeg = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'inherit'] });
  ffmpeg.on('exit', (code) => {
    console.error('FFmpeg exited:', code, 'Restarting in 5 seconds.');
    setTimeout(startFFmpeg, 5000);
  });
}
startFFmpeg();

const types = { '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t' };
http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (pathname === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    return res.end('ok');
  }
  const name = pathname === '/' ? '/stream/live.m3u8' : pathname;
  const file = path.resolve('/app/public', '.' + name);
  if (!file.startsWith('/app/public/')) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Stream is starting; retry in 30-60 seconds.'); }
    res.writeHead(200, {
      'content-type': types[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*'
    });
    res.end(data);
  });
}).listen(PORT, '0.0.0.0', () => console.log('HTTP server listening on', PORT));

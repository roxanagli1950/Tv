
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

let ffmpeg;

function startStream() {
  const args = [
    '-hide_banner',
    '-loglevel', 'warning',
    '-y',
    '-reconnect', '1',
    '-reconnect_streamed', '1',
    '-reconnect_delay_max', '5',
    '-i', VIDEO_URL,
    '-reconnect', '1',
    '-reconnect_streamed', '1',
    '-reconnect_delay_max', '5',
    '-i', RADIO_URL,
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-ac', '2',
    '-f', 'hls',
    '-hls_time', '4',
    '-hls_list_size', '8',
    '-hls_flags', 'delete_segments+append_list',
    '-hls_segment_filename', path.join(OUT, 'segment_%05d.ts'),
    path.join(OUT, 'live.m3u8')
  ];

  console.log('Starting combined Saalbach TV and Antenne Salzburg stream');
  ffmpeg = spawn('ffmpeg', args);

  ffmpeg.stderr.on('data', data => {
    console.log(data.toString());
  });

  ffmpeg.on('exit', code => {
    console.log('FFmpeg stopped with code:', code);
    setTimeout(startStream, 5000);
  });
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200);
    return res.end('OK');
  }

  const name = path.basename(decodeURIComponent(req.url.split('?')[0]));
  if (!name || name === '/' || name === '.') {
    res.writeHead(200);
    return res.end('Saalbach combined stream server');
  }

  const file = path.join(OUT, name);
  if (!fs.existsSync(file)) {
    res.writeHead(404);
    return res.end('Stream is starting. Please retry shortly.');
  }

  const type = name.endsWith('.m3u8')
    ? 'application/vnd.apple.mpegurl'
    : 'video/mp2t';

  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Server listening on port', PORT);
  startStream();
});

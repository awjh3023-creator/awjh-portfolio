// Only byte-identical public portfolio files listed by the build are served.
function createMediaHandler(files, fetchAsset = fetch) {
  return async function onRequest(context) {
    const request = context.request;
    const url = new URL(request.url);
    const file = files[url.pathname];
    if (!file) return new Response('Not found', { status: 404 });
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const etag = `"${file.sha256}"`;
    const headers = new Headers({
      'Content-Type': file.type,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600',
      'ETag': etag,
      'X-Content-Type-Options': 'nosniff',
    });
    if (request.headers.get('if-none-match')?.split(',').map(s => s.trim()).some(s => s === etag || s === '*')) {
      return new Response(null, { status: 304, headers });
    }
    let start = 0;
    let end = file.bytes - 1;
    let status = 200;
    const ifRange = request.headers.get('if-range');
    const range = !ifRange || ifRange === etag ? request.headers.get('range') : null;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      let valid = Boolean(match && (match[1] || match[2]));
      if (valid) {
        if (!match[1]) {
          const suffix = Number(match[2]);
          valid = Number.isSafeInteger(suffix) && suffix > 0;
          start = Math.max(0, file.bytes - suffix);
        } else {
          start = Number(match[1]);
          end = match[2] ? Math.min(Number(match[2]), end) : end;
          valid = Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end && start < file.bytes;
        }
      }
      if (!valid) {
        headers.set('Content-Range', `bytes */${file.bytes}`);
        return new Response(null, { status: 416, headers });
      }
      status = 206;
      headers.set('Content-Range', `bytes ${start}-${end}/${file.bytes}`);
    }
    headers.set('Content-Length', String(end - start + 1));
    if (request.method === 'HEAD') return new Response(null, { status, headers });

    const first = Math.floor(start / file.partSize);
    const last = Math.floor(end / file.partSize);
    async function openPart(index) {
      const offset = index * file.partSize;
      const size = Math.min(file.partSize, file.bytes - offset);
      const from = Math.max(0, start - offset);
      const to = Math.min(size - 1, end - offset);
      const response = await fetchAsset(new URL(file.parts[index], url.origin).href, {
        headers: { Range: `bytes=${from}-${to}`, 'Accept-Encoding': 'identity' },
        redirect: 'error',
        eo: { timeoutSetting: { connectTimeout: 30000, readTimeout: 60000, writeTimeout: 30000 } },
      });
      if (!response.body || ![200, 206].includes(response.status)) throw new Error('Media part unavailable');
      const partial = response.status === 206;
      if (partial && response.headers.get('content-range') !== `bytes ${from}-${to}/${size}`) {
        await response.body.cancel();
        throw new Error('Unexpected media range');
      }
      const length = Number(response.headers.get('content-length'));
      if (length && length !== (partial ? to - from + 1 : size)) {
        await response.body.cancel();
        throw new Error('Unexpected media length');
      }
      return { response, skip: partial ? 0 : from, remaining: to - from + 1 };
    }
    let initial;
    try { initial = await openPart(first); }
    catch { return new Response('Media temporarily unavailable', { status: 502, headers: { 'Cache-Control': 'no-store' } }); }
    // EdgeOne requires TransformStream rather than constructing ReadableStream.
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const transfer = (async () => {
      let reader;
      try {
        for (let index = first; index <= last; index++) {
          let { response, skip, remaining } = index === first ? initial : await openPart(index);
          reader = response.body.getReader();
          while (remaining > 0) {
            const { value, done } = await reader.read();
            if (done) throw new Error('Truncated media part');
            // EdgeOne may return ArrayBuffer rather than Uint8Array chunks.
            const chunk = value instanceof ArrayBuffer ? new Uint8Array(value)
              : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
            if (skip >= chunk.byteLength) { skip -= chunk.byteLength; continue; }
            const data = chunk.subarray(skip, Math.min(chunk.byteLength, skip + remaining));
            skip = 0;
            remaining -= data.byteLength;
            await writer.write(data);
          }
          await reader.cancel();
          reader = null;
        }
        await writer.close();
      } catch (error) {
        console.error('Portfolio media transfer failed:', error.message);
        if (reader) await reader.cancel().catch(() => {});
        await writer.abort(error).catch(() => {});
      }
    })();
    if (context.waitUntil) context.waitUntil(transfer);
    return new Response(readable, { status, headers });
  };
}

const files = {"/media/assets/triad-exhibition/assets/bright-idle-smooth-turns-4k60-web.mp4":{"bytes":55224621,"sha256":"b81027b0b73ea0c881c68f76d9c9399ab121e05c706657711d0e1a10506ac217","partSize":20971520,"parts":["/media-parts/b81027b0b73ea0c881c68f76d9c9399ab121e05c706657711d0e1a10506ac217/0.bin","/media-parts/b81027b0b73ea0c881c68f76d9c9399ab121e05c706657711d0e1a10506ac217/1.bin","/media-parts/b81027b0b73ea0c881c68f76d9c9399ab121e05c706657711d0e1a10506ac217/2.bin"],"type":"video/mp4"},"/media/assets/triad-exhibition/assets/bright-intro-4k60-web.mp4":{"bytes":84638439,"sha256":"7de85b5a5982c254fe9930b338ab441d90acad86e91ca210d99814daae2a6e27","partSize":20971520,"parts":["/media-parts/7de85b5a5982c254fe9930b338ab441d90acad86e91ca210d99814daae2a6e27/0.bin","/media-parts/7de85b5a5982c254fe9930b338ab441d90acad86e91ca210d99814daae2a6e27/1.bin","/media-parts/7de85b5a5982c254fe9930b338ab441d90acad86e91ca210d99814daae2a6e27/2.bin","/media-parts/7de85b5a5982c254fe9930b338ab441d90acad86e91ca210d99814daae2a6e27/3.bin","/media-parts/7de85b5a5982c254fe9930b338ab441d90acad86e91ca210d99814daae2a6e27/4.bin"],"type":"video/mp4"},"/media/assets/xiaozhaomao/application-public-full.png":{"bytes":37113692,"sha256":"b944ecce55d415d200ae69b2f1c1aeb34498c81090b4f1827e92a987224acadf","partSize":20971520,"parts":["/media-parts/b944ecce55d415d200ae69b2f1c1aeb34498c81090b4f1827e92a987224acadf/0.bin","/media-parts/b944ecce55d415d200ae69b2f1c1aeb34498c81090b4f1827e92a987224acadf/1.bin"],"type":"image/png"}};
export default function onRequest(context) { return createMediaHandler(files)(context); }

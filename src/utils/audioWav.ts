/**
 * Encodes a recorded MediaRecorder Blob into a compact 16 kHz mono 16-bit PCM WAV Base64 payload,
 * falling back cleanly to the raw recorded audio format if AudioContext decoding is unavailable.
 */
function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function encodeMonoWav16k(channelData: Float32Array, sourceRate: number): Uint8Array {
  const targetRate = 16000;
  const ratio = sourceRate / targetRate;
  const targetLen = Math.max(1, Math.floor(channelData.length / ratio));
  const buffer = new ArrayBuffer(44 + targetLen * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + targetLen * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, targetLen * 2, true);

  let offset = 44;
  for (let i = 0; i < targetLen; i++) {
    const srcIdx = i * ratio;
    const i0 = Math.floor(srcIdx);
    const i1 = Math.min(channelData.length - 1, i0 + 1);
    const frac = srcIdx - i0;
    const sample = channelData[i0] * (1 - frac) + channelData[i1] * frac;
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

export async function encodeAudioBlobToWavBase64(blob: Blob): Promise<{
  base64: string;
  format: 'wav' | 'webm' | 'mp4' | 'ogg';
  mimeType: string;
}> {
  const AudioCtx =
    typeof window !== 'undefined'
      ? (window.AudioContext || (window as any).webkitAudioContext)
      : undefined;

  if (AudioCtx) {
    let ctx: AudioContext | null = null;
    try {
      const arrayBuf = await blob.arrayBuffer();
      ctx = new AudioCtx();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      const numChannels = Math.max(1, decoded.numberOfChannels);
      const len = decoded.length;
      const mono = new Float32Array(len);

      for (let c = 0; c < numChannels; c++) {
        const data = decoded.getChannelData(c);
        for (let i = 0; i < len; i++) {
          mono[i] += data[i] / numChannels;
        }
      }

      const wavBytes = encodeMonoWav16k(mono, decoded.sampleRate);
      return {
        base64: uint8ToBase64(wavBytes),
        format: 'wav',
        mimeType: 'audio/wav',
      };
    } catch {
      // Fallback to raw recorded format if browser cannot decode its own MediaRecorder container
    } finally {
      if (ctx && ctx.state !== 'closed') {
        try {
          await ctx.close();
        } catch {}
      }
    }
  }

  const rawBuf = new Uint8Array(await blob.arrayBuffer());
  const mime = (blob.type || 'audio/webm').split(';')[0].trim();
  const format: 'webm' | 'mp4' | 'ogg' = mime.includes('mp4')
    ? 'mp4'
    : mime.includes('ogg')
      ? 'ogg'
      : 'webm';
  return {
    base64: uint8ToBase64(rawBuf),
    format,
    mimeType: mime,
  };
}

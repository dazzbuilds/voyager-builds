/* Owner W13. The one gentle limiter at the end: it looks 4 ms ahead and turns the whole sound down for a short time instead of cutting tops off.
   Needed because a heavy foot a few metres away is, on the one loudness scale, louder than a loudspeaker can be. Ceiling -2.5 dB (between the samples it stays under -1). */
const CODE = `registerProcessor('forest-limit', class extends AudioWorkletProcessor {
  constructor(){ super(); const L = this.L = Math.round(sampleRate * .004); this.d = [new Float32Array(L), new Float32Array(L)]; this.box = new Float64Array(L).fill(1); this.sum = L; this.q = []; this.n = 0; this.r = 1; this.k = 1 - Math.exp(-1 / (sampleRate * .25)) }
  process(inputs, outputs){ const x = inputs[0], y = outputs[0], L = this.L, q = this.q, C = .75
    for (let i = 0; i < y[0].length; i++) { const a = x[0] ? x[0][i] : 0, b = x[1] ? x[1][i] : a, p = Math.max(Math.abs(a), Math.abs(b)), need = p > C ? C / p : 1, n = this.n++, at = n % L
      while (q.length && q[q.length - 1][1] >= need) q.pop(); q.push([n, need]); if (q[0][0] <= n - L) q.shift()
      this.r = Math.min(q[0][1], this.r + (1 - this.r) * this.k); this.sum += this.r - this.box[at]; this.box[at] = this.r; const g = Math.min(1, this.sum / L)
      const o = (n + 1) % L; this.d[0][at] = a; this.d[1][at] = b; y[0][i] = this.d[0][o] * g; if (y[1]) y[1][i] = this.d[1][o] * g }
    return true } })`
const added = new WeakMap<BaseAudioContext, Promise<void>>()
/** puts the limiter between two nodes; where worklets are missing they are joined directly and the safety curve behind does the work */
export async function limiter(ac: BaseAudioContext, from: AudioNode, to: AudioNode) {
  try { if ((globalThis as { __raw?: boolean }).__raw /* tests: the parts by themselves, untouched */) { from.connect(to); return } if (!ac.audioWorklet) throw new Error('no worklet'); let p = added.get(ac); if (!p) { const url = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' })); added.set(ac, p = ac.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url))) } await p
    const n = new AudioWorkletNode(ac, 'forest-limit', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }); from.connect(n).connect(to) } catch (e) { console.warn('sound limiter', e); from.connect(to) }
}

const ends = new WeakMap<BaseAudioContext, AudioNode>()
/** R-run cure: the one end of everything that sounds (mixer, the hunter's thud, the visitor's own knocks, music): the same soft limiter once more over the sum (true peak under -1 dB), and the sound comes up over 1.5 s when the eyes open */
export function endOf(ac: BaseAudioContext): AudioNode {
  let n = ends.get(ac); if (n) return n
  const input = ac.createGain(), up = ac.createGain(), t = ac.currentTime; up.gain.setValueAtTime(0, t); up.gain.linearRampToValueAtTime(1, t + 1.5); up.connect(ac.destination); void limiter(ac, input, up); ends.set(ac, n = input); return n
}

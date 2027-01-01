/** a file of data/ as a picture: the packed game keeps AVIF under the names of before, so the file itself says what it is */
export const blob = (b: ArrayBuffer) => new Blob([b], { type: new TextDecoder().decode(new Uint8Array(b, 4, 4)) === 'ftyp' ? 'image/avif' : new TextDecoder().decode(new Uint8Array(b, 0, 4)) === 'RIFF' ? 'image/webp' : 'image/png' })

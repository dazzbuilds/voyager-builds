export type Filter = [string, number?, number?]
export function encode(a: Uint8Array, type: string, f: Filter): Uint8Array
export function decode(src: Uint8Array, type: string, n: number, f: any): Uint8Array

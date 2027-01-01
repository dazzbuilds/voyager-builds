import { blob } from './blob'
import { uncoil } from './coil'
/* Unpacks pictures and files of numbers beside the page. On the page itself every picture first waits for the browser to take the file (2.7 s in the first 8 s behind the title, 1 Jan) */
onmessage = async (e: MessageEvent<{ id: number; b: ArrayBuffer; numbers?: boolean }>) => { const { id, b, numbers } = e.data, back = (o: object, give: Transferable[] = []) => (postMessage as any)({ id, ...o }, give)
  try { if (numbers) { const i = uncoil(b); back({ i }, [i]) } else { const i = await createImageBitmap(blob(b), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); back({ i }, [i]) } } catch (x) { back({ no: String(x) }) } }

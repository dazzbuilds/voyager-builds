/* Owner W16. What the browser tells about the device, read once at the start. Nothing is sent anywhere. */
const Q = new URLSearchParams(location.search), nav = navigator as any
/** a finger and no mouse: phone or tablet */ export const hand = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches
/** phone setting: small pictures, light shapes, memory limit. ?q=low|middle|high decides otherwise */ export const phone = Q.has('q') ? Q.get('q') === 'low' : hand || (nav.deviceMemory ?? 8) <= 4
/** built-in browser of an app (X, Instagram ..): no address bar of its own, back gesture at the edges, often less memory */ export const inApp = /Twitter|FBAN|FBAV|Instagram|Line\/|; wv\)/.test(navigator.userAgent) || (/iPhone|iPad/.test(navigator.userAgent) && !/Safari\//.test(navigator.userAgent))
/** wants little data: takes the small pictures too */ export const thrifty = !!nav.connection?.saveData
export const small = Q.has('pictures') ? Q.get('pictures') === 'half' : phone || thrifty

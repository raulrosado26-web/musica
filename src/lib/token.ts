import { hmac } from '@noble/hashes/hmac.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { utf8ToBytes } from '@noble/hashes/utils.js'

/**
 * Token de controlador = base64url(HMAC-SHA256(hostSecret, "<channelId>.<nonce>")).
 * La Edge Function `claim` lo firma y la lap lo verifica sin ir al servidor.
 * Se usa @noble/hashes porque WebCrypto (crypto.subtle) no existe en páginas
 * servidas por http:// en la red local.
 */
export function signToken(hostSecret: string, channelId: string, nonce: string): string {
  const mac = hmac(sha256, utf8ToBytes(hostSecret), utf8ToBytes(`${channelId}.${nonce}`))
  return base64url(mac)
}

export function verifyToken(hostSecret: string, channelId: string, nonce: string, token: string): boolean {
  if (typeof token !== 'string' || typeof nonce !== 'string') return false
  const expected = signToken(hostSecret, channelId, nonce)
  if (expected.length !== token.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i)
  return diff === 0
}

function base64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Identificador aleatorio (crypto.randomUUID tampoco existe sin HTTPS). */
export function randomId(bytes = 16): string {
  const arr = crypto.getRandomValues(new Uint8Array(bytes))
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function randomUuid(): string {
  const h = randomId(16)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`
}

const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export function randomCode(): string {
  const arr = crypto.getRandomValues(new Uint8Array(5))
  return Array.from(arr, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('')
}

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 5)
}

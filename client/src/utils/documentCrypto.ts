import { PDFDocument } from 'pdf-lib'
import type { SignaturePlacement, SignatureRequest } from '../types'

export function roundPoint(value: number) {
  return Math.round(value * 100) / 100
}

function bytesToBase64Url(bytes: Uint8Array) {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/u, '')
}

function base64UrlToBytes(value: string) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0))
}

function toArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

export function generateDocumentSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return `sayig-v1_${bytesToBase64Url(bytes)}`
}

function parseDocumentSecret(secret: string) {
  const trimmed = secret.trim()
  if (!trimmed.startsWith('sayig-v1_')) {
    throw new Error('Enter a valid Sayig document secret.')
  }

  const bytes = base64UrlToBytes(trimmed.slice('sayig-v1_'.length))
  if (bytes.length !== 32) {
    throw new Error('Enter a valid Sayig document secret.')
  }

  return bytes
}

async function deriveDocumentKey(secret: string, salt: Uint8Array) {
  const keyMaterial = await crypto.subtle.importKey('raw', toArrayBuffer(parseDocumentSecret(secret)), 'HKDF', false, [
    'deriveKey',
  ])

  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toArrayBuffer(salt),
      info: new TextEncoder().encode('sayig document encryption v1'),
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptBytes(bytes: Uint8Array, secret: string) {
  const salt = crypto.getRandomValues(new Uint8Array(32))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveDocumentKey(secret, salt)
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, toArrayBuffer(bytes))

  return {
    bytes: new Uint8Array(ciphertext),
    algorithm: 'AES-256-GCM-HKDF-SHA256',
    salt: bytesToBase64Url(salt),
    iv: bytesToBase64Url(iv),
  }
}

export async function decryptBytes(bytes: Uint8Array, secret: string, metadata?: SignatureRequest['document']) {
  if (!metadata?.encryptionSalt || !metadata.encryptionIv) {
    throw new Error('This document is missing encryption metadata.')
  }

  const key = await deriveDocumentKey(secret, base64UrlToBytes(metadata.encryptionSalt))
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(base64UrlToBytes(metadata.encryptionIv)) },
    key,
    toArrayBuffer(bytes),
  )

  return new Uint8Array(plaintext)
}

export async function sha256Hex(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(bytes))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function dataUrlToBytes(value: string) {
  const match = /^data:([^;]+);base64,(.+)$/iu.exec(value.trim())
  const base64 = match ? match[2] : value.trim()
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
}

async function embedSignatureImage(pdf: PDFDocument, signatureValue: string) {
  const bytes = dataUrlToBytes(signatureValue)

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return pdf.embedJpg(bytes)
  }

  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return pdf.embedPng(bytes)
  }

  try {
    return await pdf.embedPng(bytes)
  } catch {
    return pdf.embedJpg(bytes)
  }
}

export async function stampSignatureOnPdf(pdfBytes: Uint8Array, signatureValue: string, placement: SignaturePlacement) {
  const pdf = await PDFDocument.load(pdfBytes)
  const page = pdf.getPage(placement.pageNumber - 1)
  const signatureImage = await embedSignatureImage(pdf, signatureValue)

  page.drawImage(signatureImage, {
    x: placement.x,
    y: placement.y,
    width: placement.width,
    height: placement.height,
  })

  return new Uint8Array(await pdf.save())
}


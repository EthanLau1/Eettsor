// Browser and Worker implementation. 浏览器与云端沿用同一套纯 JS 算法。
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'
export { sha256 }
export { blake2b } from '@noble/hashes/blake2.js'
export const textDigest = text => bytesToHex(sha256(utf8ToBytes(text)))

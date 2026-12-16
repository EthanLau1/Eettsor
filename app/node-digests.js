// The offline tools already have these hashes in Node. 本机复用 Node 自带的散列算法。
import { createHash } from 'node:crypto'
export const sha256 = bytes => createHash('sha256').update(bytes).digest()
export const blake2b = bytes => createHash('blake2b512').update(bytes).digest()
export const textDigest = text => sha256(text).toString('hex')

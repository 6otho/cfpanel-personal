// 纯 TypeScript 实现的 BLAKE3 哈希（仅哈希模式，无 keyed / derive_key）。
//
// Scripting 运行时的 `Crypto` 只提供 MD5 / SHA 家族，没有 BLAKE3，而 Cloudflare
// Pages Direct Upload 的资产寻址要求资产哈希必须是 BLAKE3。本文件提供最小可用实现，
// 移植自 BLAKE3 官方参考实现（reference_impl.py）。
//
// 已用官方测试向量自校验：
//   - 空输入 -> af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262
//   - "abc"  -> 6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85

const OUT_LEN = 32
const BLOCK_LEN = 64
const CHUNK_LEN = 1024

const CHUNK_START = 1 << 0
const CHUNK_END = 1 << 1
const PARENT = 1 << 2
const ROOT = 1 << 3

const IV = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]

const MSG_PERMUTATION = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8]

function rotr32(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) >>> 0
}

function g(state: number[], a: number, b: number, c: number, d: number, mx: number, my: number): void {
  state[a] = (state[a] + state[b] + mx) >>> 0
  state[d] = rotr32(state[d] ^ state[a], 16)
  state[c] = (state[c] + state[d]) >>> 0
  state[b] = rotr32(state[b] ^ state[c], 12)
  state[a] = (state[a] + state[b] + my) >>> 0
  state[d] = rotr32(state[d] ^ state[a], 8)
  state[c] = (state[c] + state[d]) >>> 0
  state[b] = rotr32(state[b] ^ state[c], 7)
}

function roundFn(state: number[], m: number[]): void {
  // 混合列
  g(state, 0, 4, 8, 12, m[0], m[1])
  g(state, 1, 5, 9, 13, m[2], m[3])
  g(state, 2, 6, 10, 14, m[4], m[5])
  g(state, 3, 7, 11, 15, m[6], m[7])
  // 混合对角线
  g(state, 0, 5, 10, 15, m[8], m[9])
  g(state, 1, 6, 11, 12, m[10], m[11])
  g(state, 2, 7, 8, 13, m[12], m[13])
  g(state, 3, 4, 9, 14, m[14], m[15])
}

function permute(m: number[]): number[] {
  const permuted = new Array<number>(16)
  for (let i = 0; i < 16; i++) {
    permuted[i] = m[MSG_PERMUTATION[i]]
  }
  return permuted
}

// 返回 16 个 32 位字（完整压缩输出，root 输出取前若干字）。
function compress(
  chainingValue: number[],
  blockWords: number[],
  counter: number,
  blockLen: number,
  flags: number
): number[] {
  const counterLow = counter >>> 0
  const counterHigh = Math.floor(counter / 0x100000000) >>> 0

  const state = [
    chainingValue[0], chainingValue[1], chainingValue[2], chainingValue[3],
    chainingValue[4], chainingValue[5], chainingValue[6], chainingValue[7],
    IV[0], IV[1], IV[2], IV[3],
    counterLow, counterHigh, blockLen >>> 0, flags >>> 0,
  ]

  let block = blockWords.slice()
  for (let r = 0; r < 7; r++) {
    roundFn(state, block)
    if (r < 6) {
      block = permute(block)
    }
  }

  for (let i = 0; i < 8; i++) {
    state[i] = (state[i] ^ state[i + 8]) >>> 0
    state[i + 8] = (state[i + 8] ^ chainingValue[i]) >>> 0
  }

  return state
}

function wordsFromLittleEndianBytes(bytes: Uint8Array): number[] {
  const words = new Array<number>(bytes.length / 4)
  for (let i = 0; i < words.length; i++) {
    const o = i * 4
    words[i] = ((bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0)
  }
  return words
}

function first8(words: number[]): number[] {
  return words.slice(0, 8)
}

// 可继续扩展的输出节点。
class Output {
  constructor(
    private inputChainingValue: number[],
    private blockWords: number[],
    private counter: number,
    private blockLen: number,
    private flags: number
  ) {}

  chainingValue(): number[] {
    return first8(compress(this.inputChainingValue, this.blockWords, this.counter, this.blockLen, this.flags))
  }

  rootOutputBytes(length: number): Uint8Array {
    const out = new Uint8Array(length)
    let outPos = 0
    let counter = 0
    while (outPos < length) {
      const words = compress(this.inputChainingValue, this.blockWords, counter, this.blockLen, this.flags | ROOT)
      for (let i = 0; i < words.length && outPos < length; i++) {
        const word = words[i]
        for (let b = 0; b < 4 && outPos < length; b++) {
          out[outPos++] = (word >>> (8 * b)) & 0xff
        }
      }
      counter++
    }
    return out
  }
}

class ChunkState {
  chainingValue: number[]
  chunkCounter: number
  block: Uint8Array
  blockLen: number
  blocksCompressed: number
  flags: number

  constructor(keyWords: number[], chunkCounter: number, flags: number) {
    this.chainingValue = keyWords.slice()
    this.chunkCounter = chunkCounter
    this.block = new Uint8Array(BLOCK_LEN)
    this.blockLen = 0
    this.blocksCompressed = 0
    this.flags = flags
  }

  len(): number {
    return BLOCK_LEN * this.blocksCompressed + this.blockLen
  }

  startFlag(): number {
    return this.blocksCompressed === 0 ? CHUNK_START : 0
  }

  update(input: Uint8Array): void {
    let offset = 0
    while (offset < input.length) {
      if (this.blockLen === BLOCK_LEN) {
        const blockWords = wordsFromLittleEndianBytes(this.block)
        this.chainingValue = first8(
          compress(this.chainingValue, blockWords, this.chunkCounter, BLOCK_LEN, this.flags | this.startFlag())
        )
        this.blocksCompressed++
        this.block = new Uint8Array(BLOCK_LEN)
        this.blockLen = 0
      }

      const want = BLOCK_LEN - this.blockLen
      const take = Math.min(want, input.length - offset)
      this.block.set(input.subarray(offset, offset + take), this.blockLen)
      this.blockLen += take
      offset += take
    }
  }

  output(): Output {
    const blockWords = wordsFromLittleEndianBytes(this.block)
    return new Output(
      this.chainingValue,
      blockWords,
      this.chunkCounter,
      this.blockLen,
      this.flags | this.startFlag() | CHUNK_END
    )
  }
}

function parentOutput(leftCv: number[], rightCv: number[], keyWords: number[], flags: number): Output {
  const blockWords = leftCv.concat(rightCv)
  return new Output(keyWords, blockWords, 0, BLOCK_LEN, PARENT | flags)
}

function parentCv(leftCv: number[], rightCv: number[], keyWords: number[], flags: number): number[] {
  return parentOutput(leftCv, rightCv, keyWords, flags).chainingValue()
}

class Hasher {
  private chunkState: ChunkState
  private keyWords: number[]
  private cvStack: number[][]
  private flags: number

  constructor() {
    this.keyWords = IV.slice()
    this.chunkState = new ChunkState(this.keyWords, 0, 0)
    this.cvStack = []
    this.flags = 0
  }

  private addChunkChainingValue(newCv: number[], totalChunks: number): void {
    let cv = newCv
    let chunks = totalChunks
    while ((chunks & 1) === 0) {
      cv = parentCv(this.cvStack.pop() as number[], cv, this.keyWords, this.flags)
      chunks >>= 1
    }
    this.cvStack.push(cv)
  }

  update(input: Uint8Array): void {
    let offset = 0
    while (offset < input.length) {
      if (this.chunkState.len() === CHUNK_LEN) {
        const chunkCv = this.chunkState.output().chainingValue()
        const totalChunks = this.chunkState.chunkCounter + 1
        this.addChunkChainingValue(chunkCv, totalChunks)
        this.chunkState = new ChunkState(this.keyWords, totalChunks, this.flags)
      }

      const want = CHUNK_LEN - this.chunkState.len()
      const take = Math.min(want, input.length - offset)
      this.chunkState.update(input.subarray(offset, offset + take))
      offset += take
    }
  }

  finalize(length: number): Uint8Array {
    let output = this.chunkState.output()
    let remaining = this.cvStack.length
    while (remaining > 0) {
      remaining--
      output = parentOutput(this.cvStack[remaining], output.chainingValue(), this.keyWords, this.flags)
    }
    return output.rootOutputBytes(length)
  }
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = ""
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0")
  }
  return hex
}

/** 计算 BLAKE3 哈希，返回十六进制字符串（默认 32 字节 / 64 hex 字符）。 */
export function blake3Hex(input: Uint8Array, outLen: number = OUT_LEN): string {
  const hasher = new Hasher()
  hasher.update(input)
  return bytesToHex(hasher.finalize(outLen))
}

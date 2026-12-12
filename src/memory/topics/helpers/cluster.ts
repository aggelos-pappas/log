export function normalized(vector: ArrayLike<number>): Float32Array {
  let length = 0
  for (let i = 0; i < vector.length; i++) length += vector[i] * vector[i]
  const scale = length > 0 ? 1 / Math.sqrt(length) : 0
  const out = new Float32Array(vector.length)
  for (let i = 0; i < vector.length; i++) out[i] = vector[i] * scale
  return out
}

export function similarity(a: Float32Array, b: Float32Array): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i]
  return sum
}

function seeded(seed: number): () => number {
  let state = seed >>> 0 || 1
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
}

function firstCentres(vectors: readonly Float32Array[], k: number, rand: () => number): Float32Array[] {
  const centres = [vectors[Math.floor(rand() * vectors.length)]]
  while (centres.length < k) {
    const distances = vectors.map((vector) => Math.max(0, 1 - Math.max(...centres.map((centre) => similarity(vector, centre)))))
    const total = distances.reduce((sum, each) => sum + each, 0)
    if (total <= 0) break
    let pick = rand() * total
    let index = 0
    while (index < distances.length - 1 && pick > distances[index]) pick -= distances[index++]
    centres.push(vectors[index])
  }
  return centres
}

export interface Clusters {
  assignment: number[]
  centres: Float32Array[]
}

export function kMeans(vectors: readonly Float32Array[], k: number, rounds: number, seed = 7): Clusters {
  if (!vectors.length) return { assignment: [], centres: [] }
  const wanted = Math.max(1, Math.min(k, vectors.length))
  let centres = firstCentres(vectors, wanted, seeded(seed))
  let assignment = vectors.map(() => 0)
  for (let round = 0; round < rounds; round++) {
    const next = vectors.map((vector) => {
      let best = 0
      let bestScore = -Infinity
      centres.forEach((centre, index) => {
        const score = similarity(vector, centre)
        if (score > bestScore) {
          bestScore = score
          best = index
        }
      })
      return best
    })
    const moved = next.some((each, index) => each !== assignment[index])
    assignment = next
    centres = centres.map((centre, index) => {
      const members = vectors.filter((_, at) => assignment[at] === index)
      if (!members.length) return centre
      const sum = new Float32Array(centre.length)
      for (const member of members) for (let i = 0; i < sum.length; i++) sum[i] += member[i]
      return normalized(sum)
    })
    if (!moved && round > 0) break
  }
  return { assignment, centres }
}

export function clusterCount(size: number, least: number, most: number): number {
  return Math.max(least, Math.min(most, Math.round(Math.sqrt(size / 2))))
}

export function nearest(vectors: readonly Float32Array[], members: readonly number[], centre: Float32Array, most: number): number[] {
  return [...members].sort((a, b) => similarity(vectors[b], centre) - similarity(vectors[a], centre)).slice(0, most)
}

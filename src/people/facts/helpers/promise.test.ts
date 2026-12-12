import { describe, expect, test } from 'bun:test'
import { fitsSlot, promiseShapeOf } from './promise'

describe('a promise is something the speaker commits to do later', () => {
  test('commitments in any wording count', () => {
    for (const line of ['I will open a PR in about 3 hours', "I'm just going to make them for us", 'Will send you everything today', 'i start right away', 'I can set it all up for you', 'I get us the partnership', 'im gonna do it in my fork and make a pr later', 'I promise a video tomorrow', 'let me find something for you real quick']) expect(promiseShapeOf(line)).toBe(true)
  })

  test('questions, wishes, would, someone else and general talk do not', () => {
    for (const line of ['People believe in you because they see your face', 'we would make bank', 'we can make money doing this work', 'Could you send me a few quid', 'I need a new job asap', 'the tool can do everything', 'Yeah he said he will let me know', 'will you send it?', 'If I could pay you again I would', 'let me know when you are free', 'post each draft here, say done when the batch is up']) expect(promiseShapeOf(line)).toBe(false)
  })

  test('each slot is checked by its own definition', () => {
    expect(fitsSlot('promisedByOwner', 'I will send it tonight')).toBe(true)
    expect(fitsSlot('promisedByThem', 'we would make bank')).toBe(false)
    expect(fitsSlot('owedToOwner', 'you owe me 20')).toBe(true)
    expect(fitsSlot('owedToOwner', 'they owe me money')).toBe(false)
    expect(fitsSlot('job', 'I work on the graph team')).toBe(true)
  })
})

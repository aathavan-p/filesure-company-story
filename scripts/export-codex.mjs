// Export a single Codex desktop thread. No model calls or network requests.
import assert from 'node:assert/strict'
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from 'node:fs'
import { createInterface } from 'node:readline'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const thread = '01a2c15b-9f12-7f20-8f5b-d345a7bffb64'
const home = process.env.CODEX_HOME || join(homedir(), '.codex')
const directory = join(home, 'sessions', '2026', '12', '29')
const files = readdirSync(directory).filter((name) => name.endsWith(thread + '.jsonl'))
assert.equal(files.length, 1, 'Expected the original FileSure Codex session')
const out = join(root, 'ai-chats')
const transcript = join(out, 'codex.md')
const verifyOnly = process.argv.includes('--check')
const originals = [
  'public/boxes.png',
  ...readdirSync(join(root, 'docs/design'))
    .filter((name) => name.endsWith('.png'))
    .map((name) => 'docs/design/' + name),
]
const entries = []
const media = []
let users = 0
let replies = 0
let updates = 0
const lines = createInterface({
  input: createReadStream(join(directory, files[0]), 'utf8'),
  crlfDelay: Infinity,
})
for await (const line of lines) {
  if (!line) continue
  const { type, payload, timestamp } = JSON.parse(line)
  if (type !== 'event_msg' || payload.type !== 'item_completed') continue
  const item = payload.item
  if (item.type === 'UserMessage' || item.type === 'AgentMessage') {
    const user = item.type === 'UserMessage'
    const update = item.phase === 'commentary'
    if (user) users++
    else if (update) updates++
    else replies++
    const label = user ? 'User' : update ? 'Codex progress' : 'Codex'
    const body = item.content
      .map((part) => {
        assert.ok(
          ['text', 'Text'].includes(part.type) && typeof part.text === 'string',
          'Unrecognized message content',
        )
        return part.text
      })
      .join('')
    entries.push({ label, timestamp, body })
  } else if (
    item.type === 'Extension' &&
    item.kind === 'image_gen.generation' &&
    item.status === 'completed'
  ) {
    const image = readFileSync(item.savedPath)
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    const existing = originals.find((name) => readFileSync(join(root, name)).equals(image))
    const filename = existing ? '../' + existing : 'media/generated-' + (media.length + 1) + '.png'
    media.push({ filename, image })
    entries.push({
      label: 'Codex image',
      timestamp,
      body: '![Generated image ' + media.length + '](' + filename + ')',
    })
  }
}
assert.ok(users >= 13 && replies >= 10 && media.length >= 6, 'Incomplete thread history')
const intro = [
  '# FileSure · Codex conversation',
  '',
  'Direct export of completed user and assistant messages, including progress updates and generated images. Times are in UTC. The original file links in messages are relative to the [project root](../).',
  '',
  '[Attached filings.json](../src/data/filings.json) · [Design files](../docs/design/) · [Screenshots](../docs/screenshots/)',
  '',
].join('\n')
const heading = (entry, i) =>
  '\n---\n\n## ' + (i + 1) + ' · ' + entry.label + ' · ' + entry.timestamp + '\n\n'
const markdown = intro + entries.map((entry, i) => heading(entry, i) + entry.body + '\n').join('')
if (!verifyOnly) {
  mkdirSync(join(out, 'media'), { recursive: true })
  for (const { filename, image } of media) {
    const target = resolve(out, filename)
    if (!existsSync(target) && filename.startsWith('media/'))
      writeFileSync(target, image, { flag: 'wx' })
  }
  if (existsSync(transcript)) {
    const previous = readFileSync(transcript, 'utf8')
    assert.ok(
      markdown.startsWith(previous),
      'Existing transcript diverges from the session. Refusing to overwrite.',
    )
  }
  writeFileSync(transcript, markdown, 'utf8')
}
const saved = readFileSync(transcript, 'utf8')
let offset = intro.length
for (const [i, entry] of entries.entries()) {
  offset += heading(entry, i).length
  assert.ok(
    saved.slice(offset, offset + entry.body.length) === entry.body,
    'Message mismatch at entry ' + (i + 1),
  )
  offset += entry.body.length + 1
}
assert.ok(saved === markdown, 'Export does not match the current session snapshot')
for (const { filename, image } of media)
  assert.ok(readFileSync(resolve(out, filename)).equals(image), 'Image mismatch')
console.log({
  users,
  replies,
  updates,
  images: media.length,
  bytes: Buffer.byteLength(saved),
  lastEntry: entries.at(-1).timestamp,
})

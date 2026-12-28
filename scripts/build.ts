import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { parse } from 'yaml'
import { compile, groups, notice } from './library.ts'

const input = Object.fromEntries(
  [...groups, 'sources'].map((group) => [
    group,
    parse(readFileSync('data/' + group + '.yaml', 'utf8')),
  ]),
)
const data = compile(input)
const api = 'public/api/v1/'
const write = (path: string, value: unknown) =>
  writeFileSync(api + path + '.json', JSON.stringify(value, null, 2) + '\n')
rmSync(api, { recursive: true, force: true })
mkdirSync(api, { recursive: true })
write('index', {
  version: 1,
  notice,
  collections: groups.map((group) => ({
    name: group,
    count: data[group].length,
    path: group + '.json',
    record: group + '/{id}.json',
  })),
  lookups: ['by-symptom/{id}.json', 'by-test/{id}.json'],
})
for (const group of groups) {
  mkdirSync(api + group)
  write(group, data[group])
  const reverse = { diseases: null, symptoms: 'by-symptom', tests: 'by-test' }[
    group
  ]
  if (reverse) mkdirSync(api + reverse)
  for (const item of data[group]) {
    write(group + '/' + item.id, item)
    if (reverse && 'diseases' in item)
      write(reverse + '/' + item.id, {
        id: item.id,
        notice,
        diseases: item.diseases,
      })
  }
}
console.log('Built ' + groups.map((g) => data[g].length + ' ' + g).join(', '))

import { readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'
import { schema, slug } from '../schemas/library.ts'

function files(root: string) {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.ya?ml$/i.test(path))
    .sort()
    .map((path) => join(root, path))
}

function read<T>(file: string, validate: (value: unknown) => T): T {
  try {
    return validate(parse(readFileSync(file, 'utf8')))
  } catch (error) {
    throw new Error(file + ': ' + String(error), { cause: error })
  }
}

// Preserve v1 collection order without exposing authoring metadata in the API.
const document = z.looseObject({
  id: slug,
  order: z.int().nonnegative().optional(),
})

export function loadLibrary(root = 'data') {
  function records(group: 'diseases' | 'symptoms' | 'tests' | 'biomarkers') {
    const folder = join(root, group)
    return files(folder)
      .map((file) =>
        read(file, (value) => {
          const item = document.parse(value)
          const parent = dirname(file)
          const expected = group === 'diseases' ? dirname(parent) : parent
          if (expected !== folder || basename(file) !== item.id + '.yaml')
            throw Error(
              'Expected ' +
                group +
                (group === 'diseases' ? '/<specialty>/' : '/') +
                item.id +
                '.yaml',
            )
          if (group === 'diseases') slug.parse(basename(parent))
          const { order = Number.MAX_SAFE_INTEGER, ...record } = item
          const validated = schema.shape[group].element.parse(record)
          return { order, record: validated }
        }),
      )
      .sort((a, b) => a.order - b.order)
      .map((item) => item.record)
  }
  const folder = join(root, 'references')
  const sources = Object.fromEntries(
    files(folder).map((file) =>
      read(file, (value) => {
        const key = slug.parse(basename(file, '.yaml'))
        if (dirname(file) !== folder)
          throw Error('Expected references/<key>.yaml')
        return [key, schema.shape.sources.valueType.parse(value)]
      }),
    ),
  )
  return schema.parse({
    sources,
    diseases: records('diseases'),
    symptoms: records('symptoms'),
    tests: records('tests'),
    biomarkers: records('biomarkers'),
  })
}

import './art.js'

const $ = (selector) => document.querySelector(selector)
const input = $('input')
const labels = {
  diseases: 'Conditions',
  symptoms: 'Symptoms',
  tests: 'Blood tests',
}
const icons = {
  Blood:
    '<path d="M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0c0-5-5-9-7-13Z"/><path d="M8 15q0 3 3 4"/>',
  Thyroid:
    '<path d="M10 10C6 3 1 3 3 9l1 8q1 6 6-1h4q5 7 6 1l1-8c2-6-3-6-7 1Z"/><path d="M10 10v6m4-6v6"/>',
  Metabolic:
    '<rect x="5" y="2" width="14" height="17" rx="4"/><path d="M9 6h6v5H9zm2 9h2m-2 4v3h2v-3"/>',
  symptoms: '<path d="M2 12h5l3-9 4 18 3-9h5"/>',
  tests: '<path d="M13 3l8 8M15 5 4 16a3 3 0 0 0 4 4L19 9M8 12h7"/>',
  arrow: '<path d="m9 6 6 6-6 6"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
}
const svg = (key, size = 17) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`
const esc = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
const icon = (item) => {
  const key = Object.hasOwn(icons, item.category)
    ? item.category
    : item.group === 'diseases'
      ? 'symptoms'
      : item.group
  return `<span class="icon ${key}">${svg(key, 26)}</span>`
}
const url = (path) => './api/v1/' + path + '.json'
const link = (item) => '#' + item.group + '/' + item.id
const groups = Object.keys(labels)
let items,
  lookup,
  notice,
  active,
  descending = false,
  group = 'diseases'
const mobile = matchMedia('(max-width:840px)')

async function read(path) {
  const response = await fetch(url(path))
  if (!response.ok) throw Error(path)
  return response.json()
}
function tabs() {
  $('#tabs').innerHTML = Object.entries({ all: 'All', ...labels })
    .map(
      ([id, name]) =>
        `<button data-group="${id}" aria-pressed="${id === group}">${name}<span>${items.filter((i) => id === 'all' || i.group === id).length}</span></button>`,
    )
    .join('')
}
function card(item) {
  const target = $('article')
  if (!item) {
    target.textContent =
      'Try another name or abbreviation, or select another category.'
    return
  }
  const related = groups.filter((g) => item[g])
  const blocks = related
    .map(
      (g) => `
    <div class="block"><h3>Related ${labels[g].toLowerCase()}</h3>
    <div class="links">${item[g]
      .map((id) => {
        const other = lookup.get(id)
        return `<a href="${link(other)}">${esc(other.name)}${svg('arrow', 14)}</a>`
      })
      .join('')}</div></div>`,
    )
    .join('')
  target.innerHTML = `
    <button id="back">← Back to list</button>
    <div class="title">${icon(item)}<div><h2>${esc(item.name)}</h2>
    <small>${esc(item.aliases.join(' · '))}</small></div>
    <span class="badge">Draft</span></div>
    <p>${esc(item.summary)}</p>${blocks}
    <details class="block"><summary>Sources (${item.sources.length}) · Awaiting clinical review</summary>
    ${item.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a>`).join('')}</details>
    <div class="actions"><button id="copy">${svg('copy')} Copy AI context</button>
    <a target="_blank" rel="noopener" href="${url(item.group + '/' + item.id)}">View JSON ↗</a></div>`
  $('#back').onclick = () => {
    location.hash = group
  }
  $('#copy').onclick = async (event) => {
    const btn = event.currentTarget
    const context = JSON.stringify(
      {
        notice,
        record: item,
        related: related.flatMap((g) => item[g].map((id) => lookup.get(id))),
      },
      null,
      2,
    )
    try {
      await navigator.clipboard.writeText(context)
      btn.textContent = 'Copied!'
      setTimeout(() => {
        btn.innerHTML = svg('copy') + ' Copy AI context'
      }, 2000)
    } catch {
      const box = document.createElement('textarea')
      box.value = context
      box.setAttribute('aria-label', 'Select and copy context')
      btn.replaceWith(box)
      box.select()
    }
  }
}
function render() {
  const query = input.value.trim().toLowerCase()
  const matches = items.filter(
    (i) =>
      (group === 'all' || i.group === group) &&
      [i.name, i.category, i.id, ...i.aliases]
        .join(' ')
        .toLowerCase()
        .includes(query),
  )
  matches.sort(
    (a, b) => a.name.localeCompare(b.name, 'en') * (descending ? -1 : 1),
  )
  active = matches.find((i) => i === active) || matches[0]
  tabs()
  $('#count').textContent =
    matches.length + ' ' + (matches.length === 1 ? 'entry' : 'entries')
  $('#list').innerHTML =
    matches
      .map(
        (i) =>
          `<a class="row" href="${link(i)}" aria-current="${i === active}">${icon(i)}
    <div>${esc(i.name)}<small>${esc(i.category || (i.group === 'tests' ? i.aliases[0] : 'Symptom'))}</small></div>${svg('arrow')}</a>`,
      )
      .join('') || 'No entries found. Try another name or abbreviation.'
  card(active)
}
function route() {
  const [page, id] = location.hash.slice(1).split('/')
  const docs = page === 'api'
  $('#library').hidden = docs
  $('#api').hidden = !docs
  $('#home').setAttribute('aria-current', !docs)
  $('#docs').setAttribute('aria-current', docs)
  if (docs) return
  const selected = lookup.get(id)
  if (selected && selected.group === page) {
    if (
      !Array.from(document.querySelectorAll('.row')).some(
        (row) => row.hash === link(selected),
      )
    ) {
      group = page
      input.value = ''
    }
    active = selected
  } else {
    group = groups.includes(page) || page === 'all' ? page : 'diseases'
    if (page === 'library' || !page) input.value = ''
    active = null
  }
  $('#browser').classList.toggle('open', !!active)
  render()
  if (selected && mobile.matches) {
    $('article').focus({ preventScroll: true })
    $('#tabs').scrollIntoView()
  } else if (selected) {
    const row = $('.row[aria-current=true]')
    if (row)
      $('#list').scrollTop =
        row.offsetTop - $('#list').firstElementChild.offsetTop
  }
}
function browse(next) {
  group = next
  active = null
  history.replaceState(null, '', '#' + group)
  $('#browser').classList.remove('open')
  render()
  $('#list').scrollTop = 0
}
async function start() {
  const [manifest, ...data] = await Promise.all(['index', ...groups].map(read))
  notice = manifest.notice
  items = data.flatMap((list, n) =>
    list.map((i) => ({ ...i, group: groups[n] })),
  )
  lookup = new Map(items.map((i) => [i.id, i]))
  const paths = [
    'index',
    ...groups,
    'diseases/hypothyroidism',
    'symptoms/fatigue',
    'tests/tsh',
    'by-symptom/fatigue',
    'by-test/tsh',
  ]
  $('#paths').innerHTML = paths
    .map(
      (path) =>
        `<a target="_blank" rel="noopener" href="${url(path)}">GET ${url(path)} ↗</a>`,
    )
    .join('')
  $('#tabs').onclick = (e) => {
    const btn = e.target.closest('button')
    if (btn) browse(btn.dataset.group)
  }
  input.disabled = false
  input.oninput = () => browse(input.value ? 'all' : 'diseases')
  $('#sort').onclick = (e) => {
    descending = !descending
    e.currentTarget.textContent = descending ? 'Z–A ↑' : 'A–Z ↓'
    render()
  }
  window.onkeydown = (e) => {
    if (
      e.key === '/' &&
      !$('#library').hidden &&
      !['INPUT', 'TEXTAREA'].includes(e.target.tagName)
    ) {
      e.preventDefault()
      input.focus()
    }
  }
  window.onhashchange = route
  route()
}
start().catch((error) => {
  console.error(error)
  $('#list').textContent =
    'Unable to load the library. Check the connection and refresh.'
})

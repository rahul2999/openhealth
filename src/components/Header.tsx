import { useState } from 'react'
import { Menu, X } from 'lucide-react'
const pages = [
  ['library', 'Library', 'home'],
  ['directory', 'Disease directory', 'directory-link'],
  ['explorer', 'Symptom explorer', 'explore'],
  ['tests', 'Blood tests', 'tests-link'],
  ['biomarkers', 'Biomarkers', 'markers-link'],
  ['graph', 'Knowledge graph', 'graph-link'],
  ['developers', 'Developers', 'docs'],
]
export function Header({ page }: { page: string }) {
  const [open, toggle] = useState(false)
  const current = pages.some(([key]) => key === page) ? page : 'library'
  return (
    <header>
      <div className="wrap">
        <a className="brand" href="./">
          <img width="34" src="./mark.svg" alt="" />
          OpenHealth
        </a>
        <button
          id="menu"
          aria-controls="navigation"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <Menu />} Menu
        </button>
        <nav
          id="navigation"
          className={open ? 'expanded' : ''}
          onClick={() => toggle(false)}
        >
          {pages.map(([key, name, id]) => (
            <a
              key={key}
              href={'#' + key}
              id={id}
              aria-current={current === key}
            >
              {name}
            </a>
          ))}
          <a
            className="github"
            aria-label="GitHub"
            href="https://github.com/rahul2999/openhealth"
            target="_blank"
            rel="noopener"
          >
            <svg
              viewBox="0 0 24 24"
              width="19"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2.16c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.02 1.76 2.69 1.25 3.35.96.11-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.19a11 11 0 0 1 5.77 0c2.2-1.5 3.16-1.19 3.16-1.19.64 1.59.24 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .7" />
            </svg>
            <span>GitHub ↗</span>
          </a>
        </nav>
      </div>
    </header>
  )
}

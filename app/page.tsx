import { FaNodeJs } from "react-icons/fa"
import type { data as PortfolioData } from "@/types/main"
import HomePage from "./HomePage"
// import { ref, get } from "firebase/database"
// import { database } from "@/firebase"

type FetchResult = {
  data: PortfolioData | null
  error: string | null
}

function buildDatabaseEndpoint(rawUrl?: string): string | null {
  const trimmed = rawUrl?.trim()
  if (!trimmed) {
    return null
  }

  try {
    const parsed = new URL(trimmed.replace(/\/+$/, ''))
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null
    }
    const basePath = parsed.pathname.replace(/\/+$/, '')
    return `${parsed.origin}${basePath}/.json${parsed.search}`
  } catch {
    return null
  }
}

function isValidPortfolioData(value: unknown): value is PortfolioData {
  if (!value || typeof value !== 'object') {
    return false
  }
  const candidate = value as Record<string, unknown>
  if (!candidate.main || typeof candidate.main !== 'object') {
    return false
  }
  const main = candidate.main as Record<string, unknown>
  return typeof main.name === 'string' && main.name.trim().length > 0
}

async function getData(): Promise<FetchResult> {
  // return await (await get(ref(database))).val()

  const endpoint = buildDatabaseEndpoint(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL)
  if (!endpoint) {
    console.error('Invalid or missing NEXT_PUBLIC_FIREBASE_DATABASE_URL')
    return {
      data: null,
      error: 'Portfolio data source is not configured properly. Please check your Firebase database URL.',
    }
  }

  try {
    const res = await fetch(endpoint, { cache: 'no-store' })

    if (!res.ok) {
      let errorDetail = ''
      try {
        errorDetail = await res.text()
      } catch {
        // Ignore body read failures when reporting the HTTP error.
      }
      console.error(`Firebase request failed (${res.status} ${res.statusText}):`, errorDetail)

      if (res.status === 401 || res.status === 403) {
        return {
          data: null,
          error: 'Portfolio data could not be loaded because database read access was denied. Please check your Firebase Realtime Database rules.',
        }
      }

      return {
        data: null,
        error: `Portfolio data is currently unavailable (status ${res.status}). Please try again later.`,
      }
    }

    const payload: unknown = await res.json()

    if (!isValidPortfolioData(payload)) {
      console.error('Firebase returned unexpected data shape (missing main.name):', payload)
      return {
        data: null,
        error: 'Portfolio data is incomplete or unavailable right now. Please try again later.',
      }
    }

    return { data: payload, error: null }
  } catch (err) {
    console.error('Failed to fetch portfolio data from Firebase:', err)
    return {
      data: null,
      error: 'Unable to reach the portfolio database right now. Please try again later.',
    }
  }
}

export default async function page() {
  const { data, error } = await getData()

  return (
    <>
      {data ?
        <HomePage data={data} />
        :
        <div className='h-screen w-screen flex flex-col items-center justify-center gap-4 px-6 text-center text-violet-600 fixed z-30 bg-gray-100 dark:bg-grey-900'>
          <FaNodeJs size={100} />
          <h1 className='text-2xl font-semibold text-gray-900 dark:text-white'>Unable to load portfolio</h1>
          <p className='max-w-md text-base text-gray-600 dark:text-gray-300'>
            {error ?? 'Portfolio data is currently unavailable. Please try again later.'}
          </p>
        </div>
      }
    </>
  )
}
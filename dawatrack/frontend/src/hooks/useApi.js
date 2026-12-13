import { useEffect, useState } from 'react'

/** Runs `fn()` (returns a promise) on mount and whenever `deps` change. Call reload() to refetch. */
export default function useApi(fn, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    fn()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message || 'Something went wrong'))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  return { data, loading, error, reload: () => setTick((t) => t + 1), setData }
}

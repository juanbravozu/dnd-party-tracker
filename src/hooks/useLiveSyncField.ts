import { useEffect, useRef } from 'react'

// Keeps `currentValue` following `computedValue` as long as it hasn't been manually
// overridden — a resync only happens when currentValue still matches the *previous*
// computedValue (i.e. it was still tracking the formula before this change). A manual
// edit that diverges from the formula is preserved indefinitely across later recalcs.
// Mirrors the HP-sync guard pattern in DMView, generalized to any single numeric field.
export function useLiveSyncField(
  computedValue: number,
  currentValue: number,
  onSync: (value: number) => void,
  enabled = true,
) {
  const prevComputedRef = useRef(computedValue)

  useEffect(() => {
    const prevComputed = prevComputedRef.current
    prevComputedRef.current = computedValue
    if (!enabled || prevComputed === computedValue) return
    if (currentValue === prevComputed) onSync(computedValue)
  }, [computedValue, currentValue, onSync, enabled])
}

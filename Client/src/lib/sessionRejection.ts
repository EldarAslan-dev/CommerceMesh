const rejection = new EventTarget()

export function onSessionRejected(listener: (signal: AbortSignal) => void) {
  const handler = (event: Event) => {
    if (event instanceof CustomEvent && event.detail instanceof AbortSignal) listener(event.detail)
  }
  rejection.addEventListener('unauthorized', handler)
  return () => rejection.removeEventListener('unauthorized', handler)
}

export function rejectSession(signal: AbortSignal) {
  if (!signal.aborted) rejection.dispatchEvent(new CustomEvent('unauthorized', { detail: signal }))
}

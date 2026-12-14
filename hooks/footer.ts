export function memoryLabel(state: string, time = '') {
  if (state === 'done') return 'mem \u2713 ' + time
  return 'mem: ' + (state === 'failed' ? 'index failed' : state)
}

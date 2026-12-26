/** Hands the link to the system, else to the clipboard; false when neither exists. */
export async function share(title: string, url: string): Promise<'shared' | 'copied' | false> {
  if (navigator.share) {
    try {
      await navigator.share({ title, url })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared'
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    return false
  }
}

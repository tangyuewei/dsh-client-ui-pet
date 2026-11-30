/**
 * Runtime detection for DeepSeek Harness Web vs. DSH Desktop.
 *
 * DSH Desktop runs the same Web client inside Electron, but its preload marks
 * the document before any client plugin loads:
 *   - macOS: `html[data-platform='darwin']`
 *   - Windows: `html[data-windows-titlebar]` (plus `--dsh-windows-titlebar-height`)
 *   - other desktop builds: `dsh-app://` origin or the `window.dshDesktop` bridge
 *
 * Plain `dsh web` sets none of these, so the plugin keeps its original layout.
 */

export type DesktopOs = 'darwin' | 'windows' | 'linux' | 'unknown'

export interface ClientRuntime {
  readonly desktop: boolean
  readonly os: DesktopOs
}

/**
 * Read the current runtime from DOM markers. Never cached: a plugin reload can
 * happen after a profile switch, and markers belong to the current generation.
 */
export function detectRuntime(): ClientRuntime {
  if (typeof document === 'undefined') return { desktop: false, os: 'unknown' }

  const root = document.documentElement
  const platform = root.dataset.platform
  const windowsCaption = root.hasAttribute('data-windows-titlebar')
  const dshAppOrigin = window.location.protocol === 'dsh-app:'
  const desktopBridge = (window as Window & { dshDesktop?: unknown }).dshDesktop !== undefined
  const desktop = platform !== undefined || windowsCaption || dshAppOrigin || desktopBridge

  let os: DesktopOs = 'unknown'
  if (platform === 'darwin') os = 'darwin'
  else if (platform === 'win32' || windowsCaption) os = 'windows'
  else if (platform === 'linux' || platform === 'x11') os = 'linux'

  return { desktop, os }
}

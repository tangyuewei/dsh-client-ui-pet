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
export type DesktopOs = 'darwin' | 'windows' | 'linux' | 'unknown';
export interface ClientRuntime {
    readonly desktop: boolean;
    readonly os: DesktopOs;
}
/**
 * Read the current runtime from DOM markers. Never cached: a plugin reload can
 * happen after a profile switch, and markers belong to the current generation.
 */
export declare function detectRuntime(): ClientRuntime;

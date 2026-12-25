import { FOCUS_READ_MS, HARNESS_EXES, PICK_GRACE_MS } from './types'
import type { FocusRead, PickAsk, ProcessRow } from './types'

const FOCUS_SCRIPT = `
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class LogFocusRead {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct Entry {
    public uint size; public uint usage; public uint pid; public IntPtr heap; public uint module; public uint threads; public uint parentPid; public int priority; public uint flags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string name;
  }
  [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32FirstW(IntPtr h, ref Entry e);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32NextW(IntPtr h, ref Entry e);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  public static List<Entry> Processes() {
    var rows = new List<Entry>();
    var snapshot = CreateToolhelp32Snapshot(2, 0);
    if (snapshot == new IntPtr(-1)) return rows;
    var e = new Entry(); e.size = (uint)Marshal.SizeOf(typeof(Entry));
    if (Process32FirstW(snapshot, ref e)) do { rows.Add(e); } while (Process32NextW(snapshot, ref e));
    CloseHandle(snapshot);
    return rows;
  }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
}
"@
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$h = [LogFocusRead]::GetForegroundWindow()
[uint32]$p = 0
[void][LogFocusRead]::GetWindowThreadProcessId($h, [ref]$p)
$sb = New-Object System.Text.StringBuilder 512
[void][LogFocusRead]::GetWindowText($h, $sb, 512)
$rows = @([LogFocusRead]::Processes() | ForEach-Object { @{ pid = [int]$_.pid; parentPid = [int]$_.parentPid; name = [string]$_.name } })
@{ pid = [int]$p; title = $sb.ToString(); processes = $rows } | ConvertTo-Json -Compress -Depth 3
`

const PICK_SCRIPT = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class LogPickWindow {
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
}
"@
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ask = $env:LOG_PICK | ConvertFrom-Json
$script:choice = $ask.fallback
$script:left = [int]$ask.seconds
$form = New-Object System.Windows.Forms.Form
$form.Text = $ask.title
$form.TopMost = $true
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.AutoSize = $true
$form.AutoSizeMode = 'GrowAndShrink'
$form.Padding = New-Object System.Windows.Forms.Padding 14
$form.Font = New-Object System.Drawing.Font 'Segoe UI', 10
$panel = New-Object System.Windows.Forms.FlowLayoutPanel
$panel.FlowDirection = 'TopDown'
$panel.WrapContents = $false
$panel.AutoSize = $true
$about = New-Object System.Windows.Forms.Label
$about.Text = $ask.body
$about.AutoSize = $true
$about.MaximumSize = New-Object System.Drawing.Size 560, 0
$about.Margin = New-Object System.Windows.Forms.Padding 0, 0, 0, 10
$panel.Controls.Add($about)
foreach ($option in $ask.options) {
  $button = New-Object System.Windows.Forms.Button
  $button.Text = $option.label
  $button.Tag = $option.id
  $button.AutoSize = $true
  $button.MinimumSize = New-Object System.Drawing.Size 560, 38
  $button.TextAlign = 'MiddleLeft'
  $button.Add_Click({ $script:choice = $this.Tag; $form.Close() })
  $panel.Controls.Add($button)
  if ($option.id -eq $ask.fallback) { $form.AcceptButton = $button }
}
$count = New-Object System.Windows.Forms.Label
$count.AutoSize = $true
$count.ForeColor = [System.Drawing.Color]::DimGray
$count.Margin = New-Object System.Windows.Forms.Padding 0, 8, 0, 0
$count.Text = "Goes to the first one in $($script:left) s unless you pick"
$panel.Controls.Add($count)
$form.Controls.Add($panel)
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 1000
$timer.Add_Tick({
  $script:left--
  if ($script:left -le 0) { $timer.Stop(); $form.Close() } else { $count.Text = "Goes to the first one in $($script:left) s unless you pick" }
})
$form.Add_Shown({
  [void][LogPickWindow]::ShowWindow($form.Handle, 5)
  [void][LogPickWindow]::SetForegroundWindow($form.Handle)
  $form.Activate()
  $timer.Start()
})
[void]$form.ShowDialog()
[Console]::Out.Write([string]$script:choice)
`

async function runPowerShell(script: string, env: Record<string, string>, ms: number): Promise<string> {
  const child = Bun.spawn(['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
    stdout: 'pipe',
    stderr: 'ignore',
    stdin: 'ignore',
    env: { ...process.env, ...env },
    windowsHide: true,
  })
  const timer = setTimeout(() => child.kill(), ms)
  try {
    const out = await new Response(child.stdout).text()
    await child.exited
    return out.trim()
  } finally {
    clearTimeout(timer)
  }
}

export async function readFocus(platform: string = process.platform): Promise<FocusRead | null> {
  if (platform !== 'win32') return null
  try {
    const out = await runPowerShell(FOCUS_SCRIPT, {}, FOCUS_READ_MS)
    const read = JSON.parse(out) as { pid?: number; title?: string; processes?: ProcessRow[] | ProcessRow }
    const processes = Array.isArray(read.processes) ? read.processes : read.processes ? [read.processes] : []
    const pid = Number(read.pid) || 0
    if (!pid) return null
    return { pid, title: String(read.title ?? ''), name: processes.find((p) => p.pid === pid)?.name ?? '', processes }
  } catch {
    return null
  }
}

export function ancestorsOf(pid: number, processes: readonly ProcessRow[]): number[] {
  const parent = new Map(processes.map((p) => [p.pid, p.parentPid]))
  const out: number[] = []
  let at = pid
  for (let step = 0; step < 32 && at > 0 && !out.includes(at); step++) {
    out.push(at)
    at = parent.get(at) ?? 0
  }
  return out
}

export function harnessOfExe(name: string): string | null {
  return HARNESS_EXES[name.toLowerCase()] ?? null
}

export async function pickWindow(ask: PickAsk, platform: string = process.platform): Promise<string> {
  if (platform !== 'win32' || ask.options.length < 2) return ask.fallback
  try {
    const out = await runPowerShell(PICK_SCRIPT, { LOG_PICK: JSON.stringify(ask) }, ask.seconds * 1000 + PICK_GRACE_MS)
    return ask.options.some((o) => o.id === out) ? out : ask.fallback
  } catch {
    return ask.fallback
  }
}

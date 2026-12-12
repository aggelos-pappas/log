Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$mutex = New-Object System.Threading.Mutex($false, "logTray")
if (-not $mutex.WaitOne(0)) { exit }

$logHome = if ($env:LOG_HOME) { $env:LOG_HOME } else { Join-Path $env:USERPROFILE ".logCli" }
$reloadFile = Join-Path $logHome "mcp\reload.json"
$ledgerFile = Join-Path $logHome "mcp\reloads.jsonl"
$iconPath = Join-Path $PSScriptRoot "..\..\site\apps\web\public\logo.ico"

function Get-State {
  if (-not (Test-Path $reloadFile)) { return $null }
  try { return Get-Content $reloadFile -Raw | ConvertFrom-Json } catch { return $null }
}

function Get-LedgerTail {
  if (-not (Test-Path $ledgerFile)) { return @() }
  return @(Get-Content $ledgerFile -Tail 5)
}

function Format-Details {
  $state = Get-State
  $lines = @()
  if ($state) {
    $alive = if ($state.proxyPid) { Get-Process -Id $state.proxyPid -ErrorAction SilentlyContinue } else { $null }
    $lines += "proxy pid:    $($state.proxyPid) $(if ($alive) { '(running)' } else { '(not running)' })"
    $lines += "server pid:   $($state.childPid)"
    $lines += "reloads:      $($state.reloads)"
    $lines += "last reload:  $($state.lastReloadAt)"
    $lines += "waiting on:   $($state.waitingOn)"
    $lines += "last error:   $($state.lastError)"
  } else {
    $lines += "no reload state at $reloadFile"
  }
  $tail = Get-LedgerTail
  if ($tail.Count) {
    $lines += ""
    $lines += "recent reloads:"
    foreach ($entry in $tail) { $lines += "  $entry" }
  }
  return ($lines -join [Environment]::NewLine)
}

$icon = if (Test-Path $iconPath) { New-Object System.Drawing.Icon($iconPath) } else { [System.Drawing.SystemIcons]::Application }

$menu = New-Object System.Windows.Forms.ContextMenuStrip
$statusItem = New-Object System.Windows.Forms.ToolStripMenuItem
$statusItem.Enabled = $false
$null = $menu.Items.Add($statusItem)
$null = $menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))

$detailsItem = $menu.Items.Add("Details...")
$detailsItem.Add_Click({
  $state = Get-State
  $title = if ($state) { "log MCP: reloads $($state.reloads)" } else { "log MCP" }
  [System.Windows.Forms.MessageBox]::Show((Format-Details), $title) | Out-Null
})

$ledgerItem = $menu.Items.Add("Open reload ledger")
$ledgerItem.Add_Click({ if (Test-Path $ledgerFile) { Start-Process notepad.exe $ledgerFile } })

$stateItem = $menu.Items.Add("Open reload state")
$stateItem.Add_Click({ if (Test-Path $reloadFile) { Start-Process notepad.exe $reloadFile } })

$refreshItem = $menu.Items.Add("Refresh")
$null = $menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
$exitItem = $menu.Items.Add("Exit")
$exitItem.Add_Click({
  $script:tray.Visible = $false
  $script:tray.Dispose()
  [System.Windows.Forms.Application]::Exit()
})

$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Icon = $icon
$tray.Text = "log MCP"
$tray.ContextMenuStrip = $menu
$tray.Visible = $true

function Update-Tray {
  $state = Get-State
  if ($state) {
    $alive = if ($state.proxyPid) { Get-Process -Id $state.proxyPid -ErrorAction SilentlyContinue } else { $null }
    $statusItem.Text = "log MCP $(if ($alive) { 'running' } else { 'stopped' }) - reloads $($state.reloads)"
    $tray.Text = "log MCP $(if ($alive) { 'running' } else { 'stopped' }), reloads $($state.reloads)"
  } else {
    $statusItem.Text = "log MCP - no reload state"
    $tray.Text = "log MCP"
  }
}

$refreshItem.Add_Click({ Update-Tray })
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 5000
$timer.Add_Tick({ Update-Tray })
$timer.Start()

Update-Tray
$tray.add_MouseDoubleClick({ [System.Windows.Forms.MessageBox]::Show((Format-Details), "log MCP") | Out-Null })
[System.Windows.Forms.Application]::Run()

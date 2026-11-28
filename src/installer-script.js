import { assertInstallableApp, WINGET_FLAGS } from './install-commands.js';

function displayName(name) {
  return String(name)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/'/g, "''")
    .trim();
}

export function buildInstallerScript(apps) {
  if (!Array.isArray(apps) || apps.length === 0) {
    return '';
  }

  const rows = apps
    .map((app) => {
      assertInstallableApp(app);
      return `  @{ Name = '${displayName(app.name)}'; Id = '${app.id}'; Source = '${app.source}' }`;
    })
    .join('\n');

  const wingetArguments = ['install', '--id', '$app.Id', '--source', '$app.Source', ...WINGET_FLAGS]
    .map((value) => (value.startsWith('$') ? value : `'${value}'`))
    .join(', ');

  return `$openwinScript = @'
param([switch]$KeepOpen)

$ErrorActionPreference = 'Stop'
trap {
  Write-Host ''
  Write-Host ('  Error: ' + $_) -ForegroundColor Red
  if ($KeepOpen) { Read-Host 'Press Enter to close' | Out-Null }
  exit 1
}

$apps = @(
${rows}
)

try { $Host.UI.RawUI.WindowTitle = 'OpenWin installer' } catch { }
$log = Join-Path $env:TEMP ('openwin-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log')
$runStarted = Get-Date
$total = $apps.Count
$appWord = 'apps'
if ($total -eq 1) { $appWord = 'app' }
$installed = 0
$already = 0
$failed = New-Object System.Collections.ArrayList
$skipped = New-Object System.Collections.ArrayList
$spinner = '|/-'
$spin = 0

function Get-Duration([int]$seconds) {
  if ($seconds -ge 60) {
    return ('{0}m {1:00}s' -f [math]::Floor($seconds / 60), ($seconds % 60))
  }
  return ('{0}s' -f $seconds)
}

Clear-Host
Write-Host ''
Write-Host ('  +' + ('-' * 54) + '+') -ForegroundColor DarkCyan
Write-Host ('  | ' + 'OpenWin installer'.PadRight(52) + ' |') -ForegroundColor Cyan
Write-Host ('  | ' + ('{0} {1} ready. One approval, then silent installs.' -f $total, $appWord).PadRight(52) + ' |') -ForegroundColor Gray
Write-Host ('  +' + ('-' * 54) + '+') -ForegroundColor DarkCyan
Write-Host ''
Write-Host '  [+] installed    [=] already installed    [-] skipped    [!] failed' -ForegroundColor DarkGray
Write-Host ''

$winget = Get-Command winget.exe -ErrorAction SilentlyContinue
if (-not $winget) {
  Write-Host '  winget is missing. Install App Installer from the Microsoft Store and run this again.' -ForegroundColor Red
  if ($KeepOpen) { Write-Host ''; Read-Host 'Press Enter to close' | Out-Null }
  return
}

('OpenWin installer  ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')) | Out-File -LiteralPath $log -Encoding UTF8

$index = 0
foreach ($app in $apps) {
  $index++
  $percent = [math]::Floor((($index - 1) / $total) * 100)
  Write-Progress -Activity 'OpenWin installer' -Status ("{0} of {1}: {2} {3}" -f $index, $total, $app.Name, $spinner[$spin % 3]) -PercentComplete $percent
  $spin++

  $arguments = @(${wingetArguments})
  $started = Get-Date
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $winget.Source
  $psi.Arguments = $arguments -join ' '
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $proc = New-Object System.Diagnostics.Process
  $proc.StartInfo = $psi
  [void]$proc.Start()
  $outTask = $proc.StandardOutput.ReadToEndAsync()
  $errTask = $proc.StandardError.ReadToEndAsync()

  while (-not $proc.HasExited) {
    $elapsed = [int](((Get-Date) - $started).TotalSeconds)
    Write-Progress -Activity 'OpenWin installer' -Status ("{0} of {1}: {2} ({3}s) {4}" -f $index, $total, $app.Name, $elapsed, $spinner[$spin % 3]) -PercentComplete $percent
    $spin++
    Start-Sleep -Milliseconds 400
  }

  $proc.WaitForExit()
  $code = $proc.ExitCode
  $elapsed = [int](((Get-Date) - $started).TotalSeconds)
  $output = $outTask.Result + $errTask.Result

  ('### {0} [{1}] exit {2}' -f $app.Name, $app.Id, $code) | Out-File -LiteralPath $log -Append -Encoding UTF8
  if ($output) { $output | Out-File -LiteralPath $log -Append -Encoding UTF8 }

  if ($code -eq 0) {
    $mark = '[+]'
    $state = 'installed'
    $color = 'Green'
    $installed++
  } elseif ($code -eq -1978335189 -or $code -eq -1978335135 -or $code -eq -1978335148) {
    $mark = '[=]'
    $state = 'already installed'
    $color = 'DarkGray'
    $already++
  } elseif ($code -eq -1978335216) {
    $mark = '[-]'
    $state = 'no installer for this PC'
    $color = 'Yellow'
    [void]$skipped.Add($app.Name)
  } else {
    $mark = '[!]'
    $state = 'failed, exit ' + $code
    $color = 'Red'
    [void]$failed.Add($app.Name + '  ' + $app.Id + '  exit ' + $code)
  }

  Write-Host ("  {0} {1,3}/{2,-3} {3,-32} {4,6}  {5}" -f $mark, $index, $total, $app.Name, (Get-Duration $elapsed), $state) -ForegroundColor $color
}

Write-Progress -Activity 'OpenWin installer' -Completed
$runSeconds = [int](((Get-Date) - $runStarted).TotalSeconds)
Write-Host ''
Write-Host ('  ' + ('-' * 54)) -ForegroundColor DarkCyan
Write-Host ('  Done in ' + (Get-Duration $runSeconds)) -ForegroundColor Cyan
Write-Host ("  {0} installed   {1} already installed   {2} skipped   {3} failed" -f $installed, $already, $skipped.Count, $failed.Count) -ForegroundColor Gray
Write-Host ('  ' + ('-' * 54)) -ForegroundColor DarkCyan

if ($failed.Count -gt 0 -or $skipped.Count -gt 0) {
  Write-Host ''
  Write-Host '  Not installed' -ForegroundColor Yellow
  foreach ($item in $skipped) { Write-Host ('    ' + $item + '  no installer') -ForegroundColor Yellow }
  foreach ($item in $failed) { Write-Host ('    ' + $item) -ForegroundColor Red }
}

if (Test-Path -LiteralPath $log) {
  Write-Host ''
  Write-Host ('  Log  ' + $log) -ForegroundColor DarkGray
}

Write-Host ''
Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue
if ($KeepOpen) { Read-Host 'Press Enter to close' | Out-Null }
'@

$openwinDir = Join-Path $env:TEMP 'openwin'
New-Item -ItemType Directory -Path $openwinDir -Force | Out-Null
$openwinPath = Join-Path $openwinDir ('install-' + [guid]::NewGuid().ToString('N') + '.ps1')
Set-Content -LiteralPath $openwinPath -Value $openwinScript -Encoding UTF8

Write-Host 'OpenWin asks for administrator rights once, then installs every app silently.' -ForegroundColor Cyan
Write-Host ''

try {
  Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "{0}" -KeepOpen' -f $openwinPath) | Out-Null
} catch {
  Remove-Item -LiteralPath $openwinPath -Force -ErrorAction SilentlyContinue
  Write-Host 'Administrator rights were declined. Nothing was installed.' -ForegroundColor Yellow
}
`;
}

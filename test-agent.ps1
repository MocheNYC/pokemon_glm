# test-agent.ps1 - QA sub-agent: runs full test suite, writes report
# Usage: powershell -File test-agent.ps1 [-Watch]
param([switch]$Watch)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root
$lastCommit = ''
function Run-Tests {
  $log = "test-report-$(Get-Date -Format 'yyyyMMdd-HHmmss').txt"
  "== QA report $(Get-Date -Format 'yyyy-MM-dd HH:mm') ==" | Out-File $log -Encoding UTF8
  $allOk = $true
  # 1 syntax
  foreach ($f in (Get-ChildItem js\*.js)) {
    node --check $f.FullName 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { "FAIL syntax: $($f.Name)" | Out-File $log -Append -Encoding UTF8; $allOk = $false }
  }
  "syntax: $(if($allOk){'OK'}else{'FAIL'})" | Out-File $log -Append -Encoding UTF8
  # 2 regression
  node tests\regression.mjs 2>&1 | Out-File $log -Append -Encoding UTF8
  if ($LASTEXITCODE -ne 0) { $allOk = $false }
  # 3 stress
  node tests\stress.mjs 2>&1 | Out-File $log -Append -Encoding UTF8
  if ($LASTEXITCODE -ne 0) { $allOk = $false }
  # 4 e2e
  node tests\e2e.mjs 2>&1 | Out-File $log -Append -Encoding UTF8
  if ($LASTEXITCODE -ne 0) { $allOk = $false }
  $verdict = if ($allOk) { 'ALL GREEN' } else { 'FAILURES - need fixes' }
  "verdict: $verdict" | Out-File $log -Append -Encoding UTF8
  Get-Content $log | Select-Object -Last 4 | Write-Output
  return $allOk
}
if (-not $Watch) { exit $(if (Run-Tests) { 0 } else { 1 }) }
# Watch mode: poll git log, run tests on new commit
Write-Output 'test-agent watching for new commits...'
while ($true) {
  $c = git log -1 --format=%h 2>$null
  if ($c -and $c -ne $lastCommit) {
    if ($lastCommit) {
      Write-Output "new commit $c - running tests..."
      Start-Sleep 2
      $ok = Run-Tests
      Write-Output "commit $c => ok=$ok"
    }
    $lastCommit = $c
  }
  Start-Sleep 10
}

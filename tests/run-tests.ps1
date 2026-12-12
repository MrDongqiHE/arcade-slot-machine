<#
  run-tests.ps1 — 水果机（九莲宝灯）自动化测试
  用法（在 arcade-slot 目录下）：
      powershell -ExecutionPolicy Bypass -File .\tests\run-tests.ps1
  也可以在仓库根目录：.\tests\run-tests.ps1（会自动定位到上级的仓库根）
#>

# 若本脚本位于 <root>/tests/ 下，则 root 为上一级；若直接位于项目根则用当前目录
$here = $PSScriptRoot
if ((Split-Path $here -Leaf) -ieq 'tests') { $root = Split-Path $here -Parent } else { $root = $here }
Set-Location $root
Write-Host "项目根: $root" -ForegroundColor DarkGray

$edge = @(
  "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Google\Chrome\Application\chrome.exe",
  "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $edge) { Write-Host "找不到 Edge/Chrome，无法跑浏览器测试" -ForegroundColor Red; exit 1 }
Write-Host "浏览器: $edge" -ForegroundColor DarkGray

function Invoke-Suite {
  param($Title, $Maker, $Page, $Budget)
  Write-Host ""
  Write-Host ("=" * 52) -ForegroundColor Cyan
  Write-Host " $Title" -ForegroundColor Cyan
  Write-Host ("=" * 52) -ForegroundColor Cyan
  node (Join-Path $here $Maker)
  # Edge 会往 stderr 写无关日志，用 cmd 重定向，避免 PowerShell 把它当致命错误
  $cmd = '"' + $edge + '" --headless --disable-gpu --no-first-run --no-default-browser-check --virtual-time-budget=' + $Budget + ' --dump-dom "' + $root + '\' + $Page + '" > "' + $root + '\_dom.txt" 2>nul'
  cmd /c $cmd
  node (Join-Path $here 'read_dom.js') (Join-Path $root '_dom.txt')
}

Invoke-Suite "单元测试（24 盏灯 / 跑道分布 / 送灯概率 / 押注 / 投币）" "make_slot_test.js" "_smoke_test.html" 8000
Invoke-Suite "完整旋转流程（扣注 → 跑灯 → 送灯 → 结算 → 对账）" "make_flow_test.js" "_flow_test.html" 40000

Remove-Item (Join-Path $root "_smoke_test.html"), (Join-Path $root "_flow_test.html"), (Join-Path $root "_dom.txt") -Force -ErrorAction SilentlyContinue
Write-Host ""
Write-Host "测试完成。" -ForegroundColor Green

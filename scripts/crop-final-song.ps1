<#
Creates the finale music asset from 02:45 through the end of Mast Magan.

Requires FFmpeg to be installed and available on PATH:
  winget install Gyan.FFmpeg.Shared

Run from the project root:
  powershell -ExecutionPolicy Bypass -File .\scripts\crop-final-song.ps1
#>

[CmdletBinding()]
param(
  [string]$InputPath,
  [string]$OutputPath
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
if (-not $InputPath) { $InputPath = Join-Path $projectRoot 'assets\Mast Magan.mp3' }
if (-not $OutputPath) { $OutputPath = Join-Path $projectRoot 'assets\final-song.mp3' }
$ffmpeg = Get-Command ffmpeg -ErrorAction SilentlyContinue

if (-not $ffmpeg) {
  throw 'FFmpeg was not found on PATH. Install it, then run this script again. For example: winget install Gyan.FFmpeg.Shared'
}

if (-not (Test-Path -LiteralPath $InputPath -PathType Leaf)) {
  throw "Source song was not found: $InputPath"
}

& $ffmpeg.Source -hide_banner -y -ss 00:02:45 -i $InputPath -map 0:a:0 -c:a libmp3lame -q:a 2 $OutputPath

if ($LASTEXITCODE -ne 0) {
  throw "FFmpeg failed with exit code $LASTEXITCODE."
}

Write-Host "Created final-song.mp3 from 02:45: $OutputPath"

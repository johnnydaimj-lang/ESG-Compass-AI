param(
  [Parameter(Mandatory=$true)][string]$EnvironmentPath,
  [string]$OutputDirectory = '.local-tools/climada-benchmark'
)
$ErrorActionPreference = 'Stop'
$taskEnvRoot = (Resolve-Path -LiteralPath $EnvironmentPath).Path
$taskPython = Join-Path $taskEnvRoot 'python.exe'
if (-not (Test-Path -LiteralPath $taskPython -PathType Leaf)) { throw 'Isolated Python not found' }
$taskOriginalPath = $env:PATH
try {
  $env:PATH = "$taskEnvRoot;$taskEnvRoot\Library\bin;$taskEnvRoot\Scripts;$taskOriginalPath"
  & $taskPython (Join-Path $PSScriptRoot 'benchmark.py') --output $OutputDirectory
  if ($LASTEXITCODE -ne 0) { throw "Benchmark failed ($LASTEXITCODE)" }
} finally {
  $env:PATH = $taskOriginalPath
}

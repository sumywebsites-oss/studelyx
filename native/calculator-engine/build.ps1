$ErrorActionPreference = 'Stop'

$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
if (-not (Test-Path -LiteralPath $vswhere)) {
    throw 'Visual Studio Build Tools were not found.'
}

$installation = & $vswhere -latest -products Microsoft.VisualStudio.Product.BuildTools -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $installation) {
    throw 'The C++ build workload was not found.'
}

$cmake = Join-Path $installation 'Common7\IDE\CommonExtensions\Microsoft\CMake\CMake\bin\cmake.exe'
if (-not (Test-Path -LiteralPath $cmake)) {
    throw 'The bundled CMake executable was not found.'
}

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$buildDirectory = Join-Path $scriptRoot '.build'
& $cmake -S $scriptRoot -B $buildDirectory -G 'Visual Studio 17 2022' -A x64
if ($LASTEXITCODE -ne 0) { throw 'CMake configuration failed.' }
& $cmake --build $buildDirectory --config Release --target StudyFlow.CalculatorEngine
if ($LASTEXITCODE -ne 0) { throw 'CalculatorEngine build failed.' }

Write-Host "Built: $(Join-Path $scriptRoot 'bin\StudyFlow.CalculatorEngine.exe')"

<#
create-desktop-shortcut.ps1
Creates a desktop shortcut named "Avatar.lnk" that points to start-avatar-open.bat
Run with: powershell -ExecutionPolicy Bypass -File .\create-desktop-shortcut.ps1
#>

param()

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$batchPath = Join-Path $scriptDir 'start-avatar-open.bat'
if (-not (Test-Path $batchPath)) {
    Write-Host "Warning: $batchPath not found. The shortcut will still be created but won't start the app." -ForegroundColor Yellow
}

$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'Avatar.lnk'

try {
    $wsh = New-Object -ComObject WScript.Shell
    $s = $wsh.CreateShortcut($shortcutPath)
    $s.TargetPath = $batchPath
    $s.WorkingDirectory = $scriptDir
    $s.WindowStyle = 1
    $s.Description = 'Start Avatar app and open browser at http://localhost:3000'
    # Prefer bundled exe icon if available
    $exeIcon = Join-Path $scriptDir 'dist\avatar.exe'
    if (Test-Path $exeIcon) { $s.IconLocation = "$exeIcon,0" } else { $s.IconLocation = "$env:SystemRoot\system32\shell32.dll,1" }
    $s.Save()
    Write-Host "Shortcut created:" $shortcutPath -ForegroundColor Green
} catch {
    Write-Error "Failed to create shortcut: $_"
    exit 1
}

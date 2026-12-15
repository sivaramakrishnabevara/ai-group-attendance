param(
    [Parameter(Mandatory = $true)]
    [string]$RootDir
)

$ErrorActionPreference = 'SilentlyContinue'
$RootDir = $RootDir.TrimEnd('\')
$LogsDir = Join-Path $RootDir 'logs'
$LogFile = Join-Path $LogsDir 'startup.log'
$PidFile = Join-Path $LogsDir 'pids.json'

if (-not (Test-Path $LogsDir)) {
    New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null
}

function Write-Log {
    param([string]$Message, [string]$Color = 'White')
    $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    $line = "[$ts] $Message"
    Add-Content -Path $LogFile -Value $line -Encoding UTF8
    Write-Host $line -ForegroundColor $Color
}

function Stop-ProcessTree {
    param([int]$ParentPid)
    if ($ParentPid -le 0) { return $false }

    $exists = Get-Process -Id $ParentPid -ErrorAction SilentlyContinue
    if (-not $exists) { return $false }

    $allProcs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue
    function Get-Descendants([int]$id) {
        $children = $allProcs | Where-Object { $_.ParentProcessId -eq $id }
        foreach ($c in $children) {
            Get-Descendants -id $c.ProcessId
            $c.ProcessId
        }
    }

    $descendants = @(Get-Descendants -id $ParentPid)
    foreach ($dPid in $descendants) {
        Stop-Process -Id $dPid -Force -ErrorAction SilentlyContinue
    }
    Stop-Process -Id $ParentPid -Force -ErrorAction SilentlyContinue
    return $true
}

function Test-PortOpen {
    param([int]$Port)
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return [bool]$conn
}

function Stop-ProjectProcessOnPort {
    param(
        [int]$Port,
        [string]$MatchPattern,
        [string]$HealthVerifyUrl = '',
        [string]$HealthMatch = ''
    )
    $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    $isThisProjectByHttp = $false
    if ($HealthVerifyUrl -and $HealthMatch) {
        try {
            $resp = Invoke-WebRequest -Uri $HealthVerifyUrl -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($resp.Content -like "*$HealthMatch*") {
                $isThisProjectByHttp = $true
            }
        } catch {}
    }

    $stoppedAny = $false
    foreach ($c in $conns) {
        $procInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $($c.OwningProcess)" -ErrorAction SilentlyContinue
        $cmdMatch = $procInfo -and $procInfo.CommandLine -and ($procInfo.CommandLine -like "*$MatchPattern*")
        if ($cmdMatch -or $isThisProjectByHttp) {
            if (Stop-ProcessTree -ParentPid $c.OwningProcess) {
                $stoppedAny = $true
            }
        }
    }
    return $stoppedAny
}

Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host '   AI GROUP ATTENDANCE MANAGEMENT SYSTEM - SAFE SHUTDOWN' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan
Write-Log 'Initiating safe project shutdown...' 'Yellow'

$pidMap = @{}
if (Test-Path $PidFile) {
    try {
        $raw = Get-Content -Path $PidFile -Raw -Encoding UTF8
        if ($raw) {
            $obj = $raw | ConvertFrom-Json
            $obj.PSObject.Properties | ForEach-Object { $pidMap[$_.Name] = $_.Value }
        }
    } catch {}
}

$services = @(
    @{ Key = 'ngrok';      Label = 'ngrok Tunnel (Port 4040)';        Port = 4040; Match = 'rut-gigahertz-charity.ngrok-free.dev'; Url = 'http://127.0.0.1:4040/api/tunnels'; HttpMatch = 'rut-gigahertz-charity.ngrok-free.dev' },
    @{ Key = 'frontend';   Label = 'React Frontend (Port 5173)';      Port = 5173; Match = (Join-Path $RootDir 'frontend'); Url = 'http://127.0.0.1:5173'; HttpMatch = 'AI Group Attendance' },
    @{ Key = 'backend';    Label = 'Node.js Backend (Port 5001)';     Port = 5001; Match = (Join-Path $RootDir 'backend');  Url = 'http://127.0.0.1:5001/'; HttpMatch = 'AI Group Attendance Management System Backend API' },
    @{ Key = 'ai_service'; Label = 'Python AI Service (Port 8000)';   Port = 8000; Match = (Join-Path $RootDir 'ai-service'); Url = 'http://127.0.0.1:8000/openapi.json'; HttpMatch = 'AI Group Attendance Face Biometrics Service' }
)

foreach ($svc in $services) {
    $stopped = $false
    if ($pidMap.ContainsKey($svc.Key) -and $pidMap[$svc.Key].pid) {
        $trackedPid = [int]$pidMap[$svc.Key].pid
        if (Stop-ProcessTree -ParentPid $trackedPid) {
            $stopped = $true
        }
    }

    # Also ensure any child listener spawned by this project is stopped, without touching unrelated processes
    if (Test-PortOpen -Port $svc.Port) {
        if (Stop-ProjectProcessOnPort -Port $svc.Port -MatchPattern $svc.Match -HealthVerifyUrl $svc.Url -HealthMatch $svc.HttpMatch) {
            $stopped = $true
        }
    }

    Start-Sleep -Milliseconds 300
    $stillListening = Test-PortOpen -Port $svc.Port

    if ($stopped -and -not $stillListening) {
        Write-Log "STOPPED: $($svc.Label)" 'Green'
    } elseif (-not $stillListening) {
        Write-Log "NOT RUNNING: $($svc.Label)" 'Gray'
    } else {
        Write-Log "SKIPPED (unrelated process on port $($svc.Port)): $($svc.Label)" 'Yellow'
    }
}

# Clear PID tracking file
'{}' | Set-Content -Path $PidFile -Encoding UTF8

Write-Host ''
Write-Log 'MySQL (Port 3306) was intentionally left running for other applications.' 'Cyan'
Write-Host '======================================================================' -ForegroundColor Green
Write-Host '   PROJECT SHUTDOWN COMPLETE' -ForegroundColor Green
Write-Host '======================================================================' -ForegroundColor Green

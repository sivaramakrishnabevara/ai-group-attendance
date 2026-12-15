param(
    [Parameter(Mandatory = $true)]
    [string]$RootDir,
    [switch]$LocalOnly,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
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

function Test-PortOpen {
    param([int]$Port)
    try {
        $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        if ($conn) { return $true }
    } catch {}
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        $wait = $iar.AsyncWaitHandle.WaitOne(500, $false)
        if ($wait -and $client.Connected) {
            $client.EndConnect($iar)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

function Wait-HttpReady {
    param(
        [string]$Url,
        [int]$TimeoutSeconds = 40,
        [int[]]$ValidCodes = @(200, 207)
    )
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3 -Headers @{ 'ngrok-skip-browser-warning' = 'true' } -ErrorAction Stop
            if ($ValidCodes -contains [int]$resp.StatusCode) {
                return $true
            }
        } catch {
            if ($_.Exception.Response) {
                $code = [int]$_.Exception.Response.StatusCode
                if ($ValidCodes -contains $code) {
                    return $true
                }
            }
        }
        Start-Sleep -Milliseconds 1000
    }
    return $false
}

function Load-Pids {
    if (Test-Path $PidFile) {
        try {
            $raw = Get-Content -Path $PidFile -Raw -Encoding UTF8
            if ($raw) {
                $obj = $raw | ConvertFrom-Json
                $map = @{}
                $obj.PSObject.Properties | ForEach-Object { $map[$_.Name] = $_.Value }
                return $map
            }
        } catch {}
    }
    return @{}
}

function Save-Pids {
    param([hashtable]$Pids)
    $Pids | ConvertTo-Json -Depth 4 | Set-Content -Path $PidFile -Encoding UTF8
}

Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host '   AI GROUP ATTENDANCE MANAGEMENT SYSTEM - ONE-CLICK STARTUP' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan
Write-Log "Starting AI Group Attendance System from $RootDir" 'Cyan'

$pidMap = Load-Pids

# ----------------------------------------------------------------------
# 1. Detect and Start MySQL Service (Port 3306)
# ----------------------------------------------------------------------
Write-Log '[1/5] Checking Local MySQL Service (Port 3306)...' 'Yellow'
if (Test-PortOpen -Port 3306) {
    Write-Log 'MySQL is already listening on port 3306.' 'Green'
} else {
    $mysqlServices = Get-Service -Name 'MySQL*' -ErrorAction SilentlyContinue
    if (-not $mysqlServices) {
        Write-Log 'ERROR: No MySQL Windows service found. Please install or start MySQL on port 3306.' 'Red'
        exit 1
    }
    $targetService = $mysqlServices | Where-Object { $_.Name -eq 'MySQL80' } | Select-Object -First 1
    if (-not $targetService) {
        $targetService = $mysqlServices | Select-Object -First 1
    }

    if ($targetService.Status -ne 'Running') {
        Write-Log "Starting Windows service '$($targetService.Name)'..." 'Yellow'
        try {
            Start-Service -Name $targetService.Name -ErrorAction Stop
        } catch {
            Write-Log "Requesting Administrator privileges to start '$($targetService.Name)'..." 'Yellow'
            $proc = Start-Process -FilePath 'powershell.exe' -ArgumentList "-NoProfile -Command Start-Service -Name '$($targetService.Name)'" -Verb RunAs -Wait -PassThru
            if ($proc.ExitCode -ne 0) {
                Write-Log "ERROR: Failed to start MySQL service '$($targetService.Name)'." 'Red'
                exit 1
            }
        }
    }

    $mysqlDeadline = (Get-Date).AddSeconds(25)
    while (-not (Test-PortOpen -Port 3306) -and ((Get-Date) -lt $mysqlDeadline)) {
        Start-Sleep -Milliseconds 500
    }
    if (-not (Test-PortOpen -Port 3306)) {
        Write-Log 'ERROR: MySQL did not become ready on port 3306 in time.' 'Red'
        exit 1
    }
    Write-Log "MySQL ($($targetService.Name)) is ONLINE on port 3306." 'Green'
}

# ----------------------------------------------------------------------
# 2. Start Python FastAPI AI Service (Port 8000, localhost only)
# ----------------------------------------------------------------------
Write-Log '[2/5] Checking AI Service (Port 8000)...' 'Yellow'
$aiDir = Join-Path $RootDir 'ai-service'
$venvPython = Join-Path $aiDir 'venv\Scripts\python.exe'
$pythonExe = if (Test-Path $venvPython) { $venvPython } else { 'python' }

if (Test-PortOpen -Port 8000) {
    Write-Log 'AI Service is already running on port 8000. Skipping duplicate launch.' 'Green'
} else {
    $aiCmd = "title AI-SERVICE (FastAPI :8000) && cd /d `"$aiDir`" && `"$pythonExe`" -m uvicorn main:app --host 127.0.0.1 --port 8000"
    $aiProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/k', $aiCmd -PassThru
    $pidMap['ai_service'] = @{ pid = $aiProc.Id; port = 8000; title = 'AI-SERVICE (FastAPI :8000)' }
    Save-Pids -Pids $pidMap
    Write-Log "Launched AI Service window (PID: $($aiProc.Id)). Waiting for /health..." 'Cyan'
}

if (Wait-HttpReady -Url 'http://127.0.0.1:8000/health' -TimeoutSeconds 45 -ValidCodes @(200)) {
    Write-Log 'AI Service is ONLINE and healthy (http://127.0.0.1:8000/health).' 'Green'
} else {
    Write-Log 'ERROR: AI Service failed health check on port 8000.' 'Red'
    exit 1
}

# ----------------------------------------------------------------------
# 3. Start Node.js Express Backend (Port 5001)
# ----------------------------------------------------------------------
Write-Log '[3/5] Checking Backend API (Port 5001)...' 'Yellow'
$backendDir = Join-Path $RootDir 'backend'

if (Test-PortOpen -Port 5001) {
    Write-Log 'Backend is already running on port 5001. Skipping duplicate launch.' 'Green'
} else {
    $beCmd = "title BACKEND (Node.js :5001) && cd /d `"$backendDir`" && npm start"
    $beProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/k', $beCmd -PassThru
    $pidMap['backend'] = @{ pid = $beProc.Id; port = 5001; title = 'BACKEND (Node.js :5001)' }
    Save-Pids -Pids $pidMap
    Write-Log "Launched Backend window (PID: $($beProc.Id)). Waiting for /api/health..." 'Cyan'
}

if (Wait-HttpReady -Url 'http://127.0.0.1:5001/api/health' -TimeoutSeconds 30 -ValidCodes @(200, 207)) {
    Write-Log 'Backend API is ONLINE and healthy (http://127.0.0.1:5001/api/health).' 'Green'
} else {
    Write-Log 'ERROR: Backend API failed health check on port 5001.' 'Red'
    exit 1
}

# ----------------------------------------------------------------------
# 4. Start React Vite Frontend (Port 5173)
# ----------------------------------------------------------------------
Write-Log '[4/5] Checking Frontend (Port 5173)...' 'Yellow'
$frontendDir = Join-Path $RootDir 'frontend'

if (Test-PortOpen -Port 5173) {
    $isOurFrontend = $false
    try {
        $feCheck = Invoke-WebRequest -Uri 'http://127.0.0.1:5173' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
        if ($feCheck.Content -like '*AI Group Attendance*') {
            $isOurFrontend = $true
        }
    } catch {}
    if ($isOurFrontend) {
        Write-Log 'Frontend is already running on port 5173. Skipping duplicate launch.' 'Green'
    } else {
        Write-Log 'WARNING: Port 5173 is occupied by a different application. Local frontend cannot bind to 5173 until that process is stopped.' 'Yellow'
    }
} else {
    $feCmd = "title FRONTEND (React Vite :5173) && cd /d `"$frontendDir`" && npm run dev"
    $feProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/k', $feCmd -PassThru
    $pidMap['frontend'] = @{ pid = $feProc.Id; port = 5173; title = 'FRONTEND (React Vite :5173)' }
    Save-Pids -Pids $pidMap
    Write-Log "Launched Frontend window (PID: $($feProc.Id)). Waiting for http://localhost:5173..." 'Cyan'
}

if (Wait-HttpReady -Url 'http://127.0.0.1:5173' -TimeoutSeconds 30 -ValidCodes @(200)) {
    Write-Log 'Frontend is ONLINE (http://localhost:5173).' 'Green'
} else {
    Write-Log 'ERROR: Frontend did not respond on port 5173.' 'Red'
    exit 1
}

# ----------------------------------------------------------------------
# 5. Security Verification & Optional Public ngrok Tunnel
# ----------------------------------------------------------------------
Write-Log '[5/5] Running Backend Security Verification...' 'Yellow'
$securityScript = Join-Path $backendDir 'scripts\verify-security.js'
$secOutput = & node $securityScript 2>&1
$secExit = $LASTEXITCODE

$publicVerified = $false
if ($secExit -ne 0) {
    Write-Log "SECURITY VERIFICATION FAILED: $secOutput" 'Red'
    Write-Log 'Public ngrok tunneling is DISABLED until security checks pass.' 'Red'
} else {
    Write-Log 'Security verification PASSED.' 'Green'

    if (-not $LocalOnly) {
        $ngrokCmd = Get-Command ngrok -ErrorAction SilentlyContinue
        if (-not $ngrokCmd) {
            Write-Log 'ERROR: ngrok executable not found in PATH. Public tunnel skipped.' 'Red'
        } else {
            if (Test-PortOpen -Port 4040) {
                Write-Log 'ngrok inspection port 4040 is already active. Skipping duplicate launch.' 'Green'
            } else {
                $ngCmd = "title NGROK TUNNEL (:4040) && ngrok http http://127.0.0.1:5001 --url https://rut-gigahertz-charity.ngrok-free.dev"
                $ngProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/k', $ngCmd -PassThru
                $pidMap['ngrok'] = @{ pid = $ngProc.Id; port = 4040; title = 'NGROK TUNNEL (:4040)' }
                Save-Pids -Pids $pidMap
                Write-Log "Launched ngrok window (PID: $($ngProc.Id)). Waiting for tunnel..." 'Cyan'
            }

            if (Wait-HttpReady -Url 'http://127.0.0.1:4040/api/tunnels' -TimeoutSeconds 20 -ValidCodes @(200)) {
                $ngrokHealthOk = Wait-HttpReady -Url 'https://rut-gigahertz-charity.ngrok-free.dev/api/health' -TimeoutSeconds 15 -ValidCodes @(200, 207)
                $vercelHealthOk = Wait-HttpReady -Url 'https://ai-group-attendance.vercel.app/api/health' -TimeoutSeconds 15 -ValidCodes @(200, 207)
                if ($ngrokHealthOk -and $vercelHealthOk) {
                    $publicVerified = $true
                    Write-Log 'Public ngrok forwarding is ONLINE: https://rut-gigahertz-charity.ngrok-free.dev/api/health' 'Green'
                    Write-Log 'Vercel API health is ONLINE: https://ai-group-attendance.vercel.app/api/health' 'Green'
                } elseif ($ngrokHealthOk) {
                    $publicVerified = $true
                    Write-Log 'Public ngrok forwarding is ONLINE, but Vercel /api/health returned non-200.' 'Yellow'
                } else {
                    Write-Log 'WARNING: ngrok inspection is up, but public /api/health did not respond yet.' 'Yellow'
                }
            } else {
                Write-Log 'ERROR: ngrok failed to initialize on port 4040.' 'Red'
            }
        }
    } else {
        Write-Log 'Public ngrok tunnel skipped (-LocalOnly).' 'Cyan'
    }
}

# ----------------------------------------------------------------------
# Open Browser(s)
# ----------------------------------------------------------------------
if (-not $NoBrowser) {
    Write-Log 'Opening local website: http://localhost:5173' 'Green'
    Start-Process 'http://localhost:5173'
    if ($publicVerified) {
        Write-Log 'Opening online website: https://ai-group-attendance.vercel.app' 'Green'
        Start-Process 'https://ai-group-attendance.vercel.app'
    }
}

Write-Host ''
Write-Host '======================================================================' -ForegroundColor Green
Write-Host '   ALL SERVICES STARTED SUCCESSFULLY' -ForegroundColor Green
Write-Host '   - Local Frontend:  http://localhost:5173' -ForegroundColor White
Write-Host '   - Local Backend:   http://127.0.0.1:5001/api/health' -ForegroundColor White
Write-Host '   - AI Service:      http://127.0.0.1:8000/health' -ForegroundColor White
Write-Host '   - MySQL Database:  localhost:3306' -ForegroundColor White
if ($publicVerified) {
    Write-Host '   - Public Backend:  https://rut-gigahertz-charity.ngrok-free.dev' -ForegroundColor White
    Write-Host '   - Online Frontend: https://ai-group-attendance.vercel.app' -ForegroundColor White
}
Write-Host "   - Logs & PIDs:     $LogsDir" -ForegroundColor Gray
Write-Host '======================================================================' -ForegroundColor Green

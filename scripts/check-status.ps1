$ErrorActionPreference = 'SilentlyContinue'

function Test-PortOpen {
    param([int]$Port)
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    if ($conn) { return $true }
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

function Test-HttpEndpoint {
    param([string]$Url)
    try {
        $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5 -Headers @{ 'ngrok-skip-browser-warning' = 'true' } -ErrorAction Stop
        $code = [int]$resp.StatusCode
        return ($code -ge 200 -and $code -lt 400)
    } catch {
        if ($_.Exception.Response) {
            $code = [int]$_.Exception.Response.StatusCode
            return ($code -ge 200 -and $code -lt 400)
        }
        return $false
    }
}

function Print-StatusLine {
    param(
        [string]$Label,
        [bool]$IsOnline,
        [string]$Detail = ''
    )
    $padded = $Label.PadRight(36)
    Write-Host -NoNewline "  $padded : "
    if ($IsOnline) {
        Write-Host -NoNewline 'ONLINE ' -ForegroundColor Green
    } else {
        Write-Host -NoNewline 'OFFLINE' -ForegroundColor Red
    }
    if ($Detail) {
        Write-Host "  ($Detail)" -ForegroundColor DarkGray
    } else {
        Write-Host ''
    }
}

Write-Host ''
Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host '   AI GROUP ATTENDANCE MANAGEMENT SYSTEM - LIVE STATUS' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host ''

$mysqlUp    = Test-PortOpen -Port 3306
$backendUp  = Test-PortOpen -Port 5001
$aiUp       = Test-PortOpen -Port 8000
$frontendUp = Test-PortOpen -Port 5173
$ngrokUp    = Test-PortOpen -Port 4040

Print-StatusLine -Label 'MySQL Database (Port 3306)'         -IsOnline $mysqlUp    -Detail 'localhost:3306'
Print-StatusLine -Label 'Backend Express API (Port 5001)'    -IsOnline $backendUp  -Detail '127.0.0.1:5001'
Print-StatusLine -Label 'Python FastAPI AI (Port 8000)'      -IsOnline $aiUp       -Detail '127.0.0.1:8000'
Print-StatusLine -Label 'React Vite Frontend (Port 5173)'    -IsOnline $frontendUp -Detail 'localhost:5173'
Print-StatusLine -Label 'ngrok Inspection (Port 4040)'       -IsOnline $ngrokUp    -Detail '127.0.0.1:4040'

Write-Host ''
Write-Host '  --- Health APIs ---' -ForegroundColor Yellow

$localHealthOk = Test-HttpEndpoint -Url 'http://127.0.0.1:5001/api/health'
Print-StatusLine -Label 'Local Backend Health API' -IsOnline $localHealthOk -Detail 'http://127.0.0.1:5001/api/health'

if ($ngrokUp) {
    $ngrokHealthOk = Test-HttpEndpoint -Url 'https://rut-gigahertz-charity.ngrok-free.dev/api/health'
    Print-StatusLine -Label 'ngrok Public Health API' -IsOnline $ngrokHealthOk -Detail 'https://rut-gigahertz-charity.ngrok-free.dev/api/health'

    $vercelHealthOk = Test-HttpEndpoint -Url 'https://ai-group-attendance.vercel.app/api/health'
    Print-StatusLine -Label 'Vercel Health API' -IsOnline $vercelHealthOk -Detail 'https://ai-group-attendance.vercel.app/api/health'
} else {
    Write-Host '  ngrok Public Health API              : DISABLED (Local-only mode)' -ForegroundColor DarkGray
    Write-Host '  Vercel Health / Online Frontend      : DISABLED (Enable ngrok to test public)' -ForegroundColor DarkGray
}

Write-Host ''
Write-Host '======================================================================' -ForegroundColor Cyan

[CmdletBinding()]
param()

$raiz = $PSScriptRoot
$itens = [ordered]@{
    'Node.js'       = 'runtime\nodejs\node.exe'
    'Node-RED'      = 'runtime\node-red\red.js'
    'Dados Node-RED'= 'dados\node-red\flows.json'
    'Mosquitto'     = 'runtime\mosquitto\mosquitto.exe'
    'InfluxDB'      = 'runtime\influxdb\influxd.exe'
    'Dados Influx'  = 'dados\influxdb\influxd.bolt'
    'Grafana'       = 'runtime\grafana\bin\grafana.exe'
    'Banco Grafana' = 'runtime\grafana\data\grafana.db'
    'Qwen servidor' = 'runtime\qwen\lu-llama-server.exe'
    'Qwen modelo'   = 'modelos\Qwen3.5-4B-Q4_K_M.gguf'
}

Write-Host "`nVerificacao do pacote Automazoon" -ForegroundColor Cyan
$falhou = $false
foreach ($nome in $itens.Keys) {
    $caminho = Join-Path $raiz $itens[$nome]
    if (Test-Path -LiteralPath $caminho) {
        Write-Host "OK    $nome" -ForegroundColor Green
    } else {
        Write-Host "FALTA $nome - $caminho" -ForegroundColor Red
        $falhou = $true
    }
}

$memoriaGB = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)
Write-Host "`nMemoria RAM: $memoriaGB GB"
Write-Host "Windows 64 bits: $([Environment]::Is64BitOperatingSystem)"

if ($falhou) {
    Write-Host "`nPacote incompleto." -ForegroundColor Red
    exit 1
}

Write-Host "`nPacote completo e pronto para iniciar." -ForegroundColor Green

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$raiz = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$logs = Join-Path $raiz 'logs'
$arquivoPids = Join-Path $logs 'automazoon-pids.json'

New-Item -ItemType Directory -Path $logs -Force | Out-Null

function Assert-Arquivo {
    param([string]$Caminho)

    if (-not (Test-Path -LiteralPath $Caminho -PathType Leaf)) {
        throw "Arquivo obrigatorio ausente: $Caminho"
    }
}

function Get-DonosPorta {
    param([int]$Porta)

    @(
        Get-NetTCPConnection `
            -State Listen `
            -LocalPort $Porta `
            -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique
    )
}

function Assert-PortaLivre {
    param(
        [int]$Porta,
        [string]$Nome
    )

    $donos = @(Get-DonosPorta -Porta $Porta)

    if ($donos.Count -gt 0) {
        $detalhes = foreach ($pidEncontrado in $donos) {
            $processo = Get-Process `
                -Id $pidEncontrado `
                -ErrorAction SilentlyContinue

            if ($processo) {
                "$($processo.ProcessName) (PID $pidEncontrado)"
            }
            else {
                "PID $pidEncontrado"
            }
        }

        throw (
            "A porta $Porta de $Nome esta ocupada por: " +
            ($detalhes -join ', ') +
            '. Feche o servico, Docker ou programa antes de iniciar.'
        )
    }
}

function Wait-Componente {
    param(
        [int]$Porta,
        [int]$TimeoutSegundos,
        [string]$Nome,
        [int]$PidEsperado
    )

    $limite = (Get-Date).AddSeconds($TimeoutSegundos)

    while ((Get-Date) -lt $limite) {
        $processo = Get-Process `
            -Id $PidEsperado `
            -ErrorAction SilentlyContinue

        if (-not $processo) {
            throw "$Nome encerrou antes de abrir a porta $Porta."
        }

        $donos = @(Get-DonosPorta -Porta $Porta)

        if ($donos -contains $PidEsperado) {
            Write-Host "OK  $Nome na porta $Porta (PID $PidEsperado)" `
                -ForegroundColor Green
            return
        }

        Start-Sleep -Milliseconds 500
    }

    throw "$Nome nao abriu a porta $Porta dentro do tempo esperado."
}

$nodeExe      = Join-Path $raiz 'runtime\nodejs\node.exe'
$nodeRedJs    = Join-Path $raiz 'runtime\node-red\red.js'
$nodeRedDados = Join-Path $raiz 'dados\node-red'
$appMobileJs  = Join-Path $raiz 'app-mobile\servidor-local.js'
$appMobileDir = Join-Path $raiz 'app-mobile'

$mosquittoExe  = Join-Path $raiz 'runtime\mosquitto\mosquitto.exe'
$mosquittoConf = Join-Path $raiz 'runtime\mosquitto\automazoon.conf'

$influxExe   = Join-Path $raiz 'runtime\influxdb\influxd.exe'
$influxDados = Join-Path $raiz 'dados\influxdb'

$grafanaRaiz = Join-Path $raiz 'runtime\grafana'
$grafanaExe  = Join-Path $grafanaRaiz 'bin\grafana.exe'

$qwenRaiz = Join-Path $raiz 'runtime\qwen'
$qwenExe  = Join-Path $qwenRaiz 'lu-llama-server.exe'
$modelo   = Join-Path $raiz 'modelos\Qwen3.5-4B-Q4_K_M.gguf'

@(
    $nodeExe,
    $nodeRedJs,
    $appMobileJs,
    $mosquittoExe,
    $mosquittoConf,
    $influxExe,
    $grafanaExe,
    $qwenExe,
    $modelo
) | ForEach-Object {
    Assert-Arquivo -Caminho $_
}

if (Test-Path -LiteralPath $arquivoPids) {
    try {
        $conteudoPids = Get-Content -LiteralPath $arquivoPids -Raw
        $registrosAntigos = @($conteudoPids | ConvertFrom-Json) |
            Where-Object { $null -ne $_.PID }
    }
    catch {
        $registrosAntigos = @()
    }

    $aindaAtivos = foreach ($registro in $registrosAntigos) {
        $pidRegistrado = @($registro.PID) |
            Select-Object -First 1

        if ($null -ne $pidRegistrado -and "$pidRegistrado" -match '^\d+$') {
            Get-Process `
                -Id ([int]$pidRegistrado) `
                -ErrorAction SilentlyContinue
        }
    }

    if (@($aindaAtivos).Count -gt 0) {
        throw 'Existem processos registrados como ativos. Execute PARAR_AUTOMAZOON.cmd primeiro.'
    }

    Remove-Item -LiteralPath $arquivoPids -Force
}

$componentes = [ordered]@{
    1883 = 'Mosquitto'
    8086 = 'InfluxDB'
    8130 = 'Qwen local'
    3000 = 'Grafana'
    1880 = 'Node-RED'
    8090 = 'Automazoom Mobile'
}

foreach ($porta in $componentes.Keys) {
    Assert-PortaLivre `
        -Porta ([int]$porta) `
        -Nome $componentes[$porta]
}

$processosIniciados = @()

function Registrar-Processo {
    param(
        [string]$Nome,
        [int]$Porta,
        [System.Diagnostics.Process]$Processo
    )

    $registro = [PSCustomObject]@{
        Nome           = $Nome
        Porta          = $Porta
        PID            = $Processo.Id
        Executavel     = $Processo.StartInfo.FileName
        StartTimeUtc   = $Processo.StartTime.ToUniversalTime().ToString('o')
    }

    $script:processosIniciados += $registro

    $script:processosIniciados |
        ConvertTo-Json -Depth 4 |
        Set-Content `
            -LiteralPath $script:arquivoPids `
            -Encoding UTF8
}

try {
    Write-Host "`nIniciando Automazoon..." -ForegroundColor Cyan

    $processoMosquitto = Start-Process `
        -FilePath $mosquittoExe `
        -ArgumentList "-c `"$mosquittoConf`" -v" `
        -WorkingDirectory (Split-Path $mosquittoExe) `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logs 'mosquitto-out.log') `
        -RedirectStandardError (Join-Path $logs 'mosquitto-err.log') `
        -PassThru

    Registrar-Processo `
        -Nome 'Mosquitto' `
        -Porta 1883 `
        -Processo $processoMosquitto

    Wait-Componente 1883 15 'Mosquitto' $processoMosquitto.Id

    $env:INFLUXD_BOLT_PATH = Join-Path $influxDados 'influxd.bolt'
    $env:INFLUXD_ENGINE_PATH = Join-Path $influxDados 'engine'

    $arquivoSqlite = Join-Path $influxDados 'influxd.sqlite'

    if (Test-Path -LiteralPath $arquivoSqlite) {
        $env:INFLUXD_SQLITE_PATH = $arquivoSqlite
    }

    $processoInflux = Start-Process `
        -FilePath $influxExe `
        -WorkingDirectory (Split-Path $influxExe) `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logs 'influxdb-out.log') `
        -RedirectStandardError (Join-Path $logs 'influxdb-err.log') `
        -PassThru

    Registrar-Processo `
        -Nome 'InfluxDB' `
        -Porta 8086 `
        -Processo $processoInflux

    Wait-Componente 8086 45 'InfluxDB' $processoInflux.Id

    $qwenArgs = "-m `"$modelo`" --alias qwen-local --host 127.0.0.1 --port 8130 -c 2048 -ngl 0 -t 4 --reasoning off --reasoning-budget 0"

    $processoQwen = Start-Process `
        -FilePath $qwenExe `
        -ArgumentList $qwenArgs `
        -WorkingDirectory $qwenRaiz `
        -WindowStyle Minimized `
        -RedirectStandardOutput (Join-Path $logs 'qwen-out.log') `
        -RedirectStandardError (Join-Path $logs 'qwen-err.log') `
        -PassThru

    Registrar-Processo `
        -Nome 'Qwen local' `
        -Porta 8130 `
        -Processo $processoQwen

    Wait-Componente 8130 180 'Qwen local' $processoQwen.Id

    $grafanaArgs = "server --homepath `"$grafanaRaiz`""

    $processoGrafana = Start-Process `
        -FilePath $grafanaExe `
        -ArgumentList $grafanaArgs `
        -WorkingDirectory $grafanaRaiz `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logs 'grafana-out.log') `
        -RedirectStandardError (Join-Path $logs 'grafana-err.log') `
        -PassThru

    Registrar-Processo `
        -Nome 'Grafana' `
        -Porta 3000 `
        -Processo $processoGrafana

    Wait-Componente 3000 300 'Grafana' $processoGrafana.Id

    $nodeArgs = "`"$nodeRedJs`" --userDir `"$nodeRedDados`" flows.json"

    $processoNodeRed = Start-Process `
        -FilePath $nodeExe `
        -ArgumentList $nodeArgs `
        -WorkingDirectory $nodeRedDados `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logs 'node-red-out.log') `
        -RedirectStandardError (Join-Path $logs 'node-red-err.log') `
        -PassThru

    Registrar-Processo `
        -Nome 'Node-RED' `
        -Porta 1880 `
        -Processo $processoNodeRed

    Wait-Componente 1880 300 'Node-RED' $processoNodeRed.Id

    $processoApp = Start-Process `
        -FilePath $nodeExe `
        -ArgumentList "`"$appMobileJs`"" `
        -WorkingDirectory $appMobileDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logs 'app-mobile-out.log') `
        -RedirectStandardError (Join-Path $logs 'app-mobile-err.log') `
        -PassThru

    Registrar-Processo `
        -Nome 'Automazoom Mobile' `
        -Porta 8090 `
        -Processo $processoApp

    Wait-Componente 8090 30 'Automazoom Mobile' $processoApp.Id

    Write-Host "`nAutomazoon iniciado com sucesso." -ForegroundColor Green
    Write-Host 'Dashboard: http://127.0.0.1:3000/d/ad7srfw/treino-automazoon'
    Write-Host 'Aplicativo: http://127.0.0.1:8090'

    Start-Process 'http://127.0.0.1:8090'
}
catch {
    Write-Host "`nFalha durante a inicializacao:" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    Write-Host 'Encerrando componentes iniciados nesta tentativa...' -ForegroundColor Yellow

    $ordemParada = @($processosIniciados)
    [array]::Reverse($ordemParada)

    foreach ($registro in $ordemParada) {
        Stop-Process `
            -Id ([int]$registro.PID) `
            -Force `
            -ErrorAction SilentlyContinue
    }

    Remove-Item `
        -LiteralPath $arquivoPids `
        -Force `
        -ErrorAction SilentlyContinue

    throw
}


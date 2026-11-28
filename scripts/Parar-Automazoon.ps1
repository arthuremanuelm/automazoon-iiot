[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$raiz = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$logs = Join-Path $raiz 'logs'
$arquivoPids = Join-Path $logs 'automazoon-pids.json'
$portasAutomazoon = 1880,1883,3000,8086,8130

if (-not (Test-Path -LiteralPath $arquivoPids)) {
    Write-Host 'ERRO: arquivo de PIDs nao encontrado.' -ForegroundColor Red
    Write-Host 'Nenhum processo sera encerrado sem identificacao segura.' `
        -ForegroundColor Yellow
    exit 1
}

try {
    $dadosPids = Get-Content `
        -LiteralPath $arquivoPids `
        -Raw |
        ConvertFrom-Json

    $registros = @()

    foreach ($itemPid in $dadosPids) {
        $registros += $itemPid
    }

    if ($registros.Count -eq 0) {
        throw 'O arquivo de PIDs nao possui registros.'
    }
}
catch {
    Write-Host "ERRO ao ler PIDs: $($_.Exception.Message)" `
        -ForegroundColor Red
    exit 1
}

$ordemParada = @($registros)
[array]::Reverse($ordemParada)

$falhas = @()

foreach ($registro in $ordemParada) {
    try {
        if ($null -eq $registro.PID) {
            throw "Registro sem PID para $($registro.Nome)."
        }

        $pidRegistrado = [int]$registro.PID

        $processo = Get-Process `
            -Id $pidRegistrado `
            -ErrorAction SilentlyContinue

        if (-not $processo) {
            Write-Host "OK  $($registro.Nome) ja estava encerrado."
            continue
        }

        $inicioEsperado = ([datetime]$registro.StartTimeUtc).ToUniversalTime()
        $inicioAtual = $processo.StartTime.ToUniversalTime()

        $diferenca = [math]::Abs(
            ($inicioAtual - $inicioEsperado).TotalSeconds
        )

        if ($diferenca -gt 5) {
            throw 'O PID foi reutilizado por outro processo; ele foi preservado.'
        }

        Stop-Process `
            -Id $pidRegistrado `
            -Force `
            -ErrorAction Stop

        $limite = (Get-Date).AddSeconds(10)

        while (
            (Get-Process -Id $pidRegistrado -ErrorAction SilentlyContinue) -and
            (Get-Date) -lt $limite
        ) {
            Start-Sleep -Milliseconds 250
        }

        if (Get-Process -Id $pidRegistrado -ErrorAction SilentlyContinue) {
            throw 'O processo permaneceu ativo depois da parada.'
        }

        Write-Host "OK  $($registro.Nome) encerrado (PID $pidRegistrado)." `
            -ForegroundColor Green
    }
    catch {
        $falhas += "$($registro.Nome): $($_.Exception.Message)"
    }
}

Start-Sleep -Seconds 2

$pidsRegistrados = @(
    $registros |
    ForEach-Object {
        [int]$_.PID
    }
)

$processosRestantes = @(
    foreach ($pidRegistrado in $pidsRegistrados) {
        Get-Process `
            -Id $pidRegistrado `
            -ErrorAction SilentlyContinue
    }
)

$portasRestantes = @(
    Get-NetTCPConnection `
        -State Listen `
        -ErrorAction SilentlyContinue |
    Where-Object {
        $_.LocalPort -in $portasAutomazoon
    } |
    Select-Object LocalPort,OwningProcess |
    Sort-Object LocalPort -Unique
)

$portasDosProcessosRegistrados = @(
    $portasRestantes |
    Where-Object {
        $_.OwningProcess -in $pidsRegistrados
    }
)

if ($processosRestantes.Count -gt 0) {
    $falhas += 'Ainda existem processos registrados em execução.'
}

if ($portasDosProcessosRegistrados.Count -gt 0) {
    $falhas += 'Ainda existem portas abertas pelos processos registrados.'
}

if ($falhas.Count -gt 0) {
    Write-Host "`nFALHA: a parada nao foi concluida." -ForegroundColor Red

    foreach ($falha in $falhas) {
        Write-Host "- $falha" -ForegroundColor Red
    }

    if ($portasRestantes.Count -gt 0) {
        Write-Host "`nPortas ainda ocupadas:" -ForegroundColor Yellow
        $portasRestantes | Format-Table -AutoSize
    }

    exit 1
}

Remove-Item `
    -LiteralPath $arquivoPids `
    -Force `
    -ErrorAction SilentlyContinue

if ($portasRestantes.Count -gt 0) {
    Write-Host "`nOs componentes portateis foram encerrados." `
        -ForegroundColor Green
    Write-Host 'Existem portas ocupadas por outros processos:' `
        -ForegroundColor Yellow
    $portasRestantes | Format-Table -AutoSize
}
else {
    Write-Host "`nComponentes portateis encerrados." `
        -ForegroundColor Green
    Write-Host 'OK: todas as portas do Automazoon estao livres.' `
        -ForegroundColor Green
}

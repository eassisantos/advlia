# Instalação automática do ADV no Windows: WSL2 + Alpine (o Linux mais leve) + Docker Engine + painel.
#   Clique duas vezes em Instalar-ADV.cmd (na raiz do pacote). Rodar de novo = atualizar (os dados ficam).
#   Instalar-ADV.cmd -SoValidar   só confere o que já está instalado.
#
# Roda como o usuário normal (as distribuições do WSL são de cada usuário) e pede administrador só para ativar o WSL.
# Passos: confere o Windows -> ativa o WSL2 (reinicia e retoma sozinho, se precisar) -> baixa o Alpine oficial e
# confere o SHA-256 -> importa a distribuição "ADV" -> instala o Docker -> copia o projeto para /opt/adv-docker ->
# roda scripts/instalar-wsl.sh (pede a senha da advogada) -> valida tudo -> cria o atalho na área de trabalho.
# Nenhuma senha passa por argumento, log ou arquivo deste script: quem pede a senha é o instalador Linux.
param(
  [ValidateSet('Instalar', 'HabilitarWSL')] [string] $Etapa = 'Instalar',
  [int] $Porta = 8787,
  [switch] $SoValidar
)

$ErrorActionPreference = 'Continue'   # comandos nativos (wsl.exe) conferidos pelo $LASTEXITCODE
$ProgressPreference = 'SilentlyContinue' # a barra de progresso deixa o download do Windows PowerShell muito lento
$env:WSL_UTF8 = '1'                      # wsl.exe -l passa a sair em UTF-8 (sem isso vem em UTF-16)
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }

$Distro = 'ADV'
$Raiz = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Base = Join-Path $env:LOCALAPPDATA 'ADV'
$PastaWsl = Join-Path $Base 'wsl'
$Projeto = '/opt/adv-docker'           # mesmo nome de pasta: o compose chama os volumes de adv-docker_adv_dados
$Atalho = Join-Path ([Environment]::GetFolderPath('Desktop')) 'ADV - Painel.lnk'
$ChaveRetomar = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\RunOnce'

function Titulo([string] $t) { Write-Host ''; Write-Host "==> $t" -ForegroundColor Cyan }
function Ok([string] $t) { Write-Host "  [ok] $t" -ForegroundColor Green }
function Aviso([string] $t) { Write-Host "  [!]  $t" -ForegroundColor Yellow }
function Parar([string] $t) { throw $t }

function NoAdv {
  # Roda um comando como root dentro da distribuição ADV e devolve o código de saída. A saída vai para a tela.
  param([Parameter(ValueFromRemainingArguments = $true)] [string[]] $Argumentos)
  & wsl.exe -d $Distro -u root -- @Argumentos | Out-Host   # Out-Host: a saída não vira o valor da função
  return $LASTEXITCODE
}
function NoAdvQuieto {
  param([Parameter(ValueFromRemainingArguments = $true)] [string[]] $Argumentos)
  & wsl.exe -d $Distro -u root -- @Argumentos 2>$null | Out-Null
  return $LASTEXITCODE
}
function NoAdvSaida {
  param([Parameter(ValueFromRemainingArguments = $true)] [string[]] $Argumentos)
  $s = & wsl.exe -d $Distro -u root -- @Argumentos 2>$null
  return (($s | Out-String) -replace "`0", '').Trim()
}
function WslModerno { & wsl.exe --version 2>$null | Out-Null; return ($LASTEXITCODE -eq 0) }
function DistroExiste {
  $lista = (& wsl.exe -l -q 2>$null | Out-String) -replace "`0", ''
  return [bool](($lista -split "`r?`n") | Where-Object { $_.Trim() -eq $Distro })
}
function PortaDoPainel {
  $p = NoAdvSaida sh -c ". $Projeto/.env 2>/dev/null; echo `${ADV_PORTA:-$Porta}"
  if ($p -match '^\d+$') { return [int]$p } else { return $Porta }
}
function PainelAbre([int] $p) {
  try { return ((Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 "http://localhost:$p/entrar").StatusCode -eq 200) } catch { return $false }
}

# ---------- Etapa com administrador: só ativa o WSL ----------
if ($Etapa -eq 'HabilitarWSL') {
  Titulo 'Ativando o WSL2 (administrador)'
  & wsl.exe --install --no-distribution
  if ($LASTEXITCODE -eq 0) { exit 0 }
  # Windows 10 com o WSL antigo: ativa os dois recursos do Windows; o wsl --update vem depois do reinício.
  # O dism devolve 3010 quando deu certo e falta reiniciar.
  foreach ($recurso in 'Microsoft-Windows-Subsystem-Linux', 'VirtualMachinePlatform') {
    & dism.exe /online /enable-feature "/featurename:$recurso" /all /norestart
    if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne 3010) { Read-Host "Falhou ao ativar $recurso. Enter para fechar" | Out-Null; exit 1 }
  }
  exit 0
}

# ---------- Validação (no fim da instalação e com -SoValidar) ----------
function Validar {
  Titulo 'Validação'
  $item = {
    param([string] $nome, [bool] $passou, [string] $dica)
    if ($passou) { Ok $nome } else { Write-Host "  [x]  $nome - $dica" -ForegroundColor Red; $script:falhasValidacao++ }
  }
  $script:falhasValidacao = 0
  & $item 'WSL2 instalado' (WslModerno) 'rode Instalar-ADV.cmd de novo'
  $temDistro = DistroExiste
  & $item "Distribuição $Distro (Alpine)" $temDistro 'rode Instalar-ADV.cmd de novo'
  if ($temDistro) {
    $versao = (& wsl.exe -l -v 2>$null | Out-String) -replace "`0", ''
    $linha = ($versao -split "`r?`n") | Where-Object { $_ -match "\s$Distro\s" } | Select-Object -First 1
    & $item 'Distribuição no WSL 2' ([bool]($linha -match '\s2\s*$')) "converta: wsl --set-version $Distro 2"
    [void](NoAdvQuieto /usr/local/sbin/adv-iniciar-docker)
    & $item 'Docker respondendo' ((NoAdvQuieto docker info) -eq 0) 'veja: wsl -d ADV -u root -- cat /var/log/dockerd.log'
    & $item 'docker compose' ((NoAdvQuieto docker compose version) -eq 0) 'rode Instalar-ADV.cmd de novo'
    & $item "Projeto em $Projeto" ((NoAdvQuieto test -f "$Projeto/docker-compose.yml") -eq 0) 'rode Instalar-ADV.cmd de novo'
    & $item 'Configuração (.env, sem segredos)' ((NoAdvQuieto test -f "$Projeto/.env") -eq 0) 'rode Instalar-ADV.cmd de novo'
    $saude = NoAdvSaida docker inspect -f '{{.State.Health.Status}}' adv-painel
    & $item 'Painel saudável no Docker' ($saude -eq 'healthy') "situação: '$saude'. Log: wsl -d ADV -u root --cd $Projeto -- docker compose logs adv"
    $p = PortaDoPainel
    & $item "Painel abre no Windows (http://localhost:$p)" (PainelAbre $p) "confira o firewall/antivírus e tente http://127.0.0.1:$p"
  }
  & $item 'Atalho na área de trabalho' (Test-Path $Atalho) 'rode Instalar-ADV.cmd de novo'
  if ($script:falhasValidacao -eq 0) { Write-Host ''; Write-Host 'Tudo certo.' -ForegroundColor Green }
  else { Write-Host ''; Write-Host "$($script:falhasValidacao) item(ns) com problema." -ForegroundColor Red }
  return $script:falhasValidacao
}

# ---------- Instalação ----------
New-Item -ItemType Directory -Force -Path $Base | Out-Null
$Log = Join-Path $Base ("instalacao-{0:yyyyMMdd-HHmmss}.log" -f (Get-Date))
Start-Transcript -Path $Log | Out-Null
$codigo = 0
try {
  if ($SoValidar) { $codigo = [int](Validar) } else {

  Titulo 'Conferindo o Windows'
  $build = [Environment]::OSVersion.Version.Build
  if ($build -lt 19041) { Parar "Windows antigo (build $build). O WSL2 precisa do Windows 10 2004 (build 19041) ou mais novo." }
  if (-not [Environment]::Is64BitOperatingSystem) { Parar 'O WSL2 precisa do Windows de 64 bits.' }
  $arq = switch ($env:PROCESSOR_ARCHITECTURE) { 'AMD64' { 'x86_64' } 'ARM64' { 'aarch64' } default { $null } }
  if (-not $arq) { Parar "Processador $env:PROCESSOR_ARCHITECTURE não suportado." }
  Ok "Windows build $build, $arq"

  $cs = Get-CimInstance Win32_ComputerSystem
  $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
  if (-not $cs.HypervisorPresent -and -not $cpu.VirtualizationFirmwareEnabled) {
    Parar 'A virtualização está desligada na BIOS/UEFI do computador (Intel VT-x ou AMD-V/SVM). Ligue na BIOS e rode de novo.'
  }
  Ok 'Virtualização ligada'
  $gb = [math]::Round($cs.TotalPhysicalMemory / 1GB, 1)
  if ($gb -lt 4) { Aviso "Memória: $gb GB. Funciona, mas 4 GB ou mais é o recomendado." } else { Ok "Memória: $gb GB" }
  $livre = [math]::Round((Get-PSDrive -Name ($env:LOCALAPPDATA.Substring(0, 1))).Free / 1GB, 1)
  if ($livre -lt 5) { Parar "Pouco espaço livre no disco ($livre GB). São necessários 5 GB." }
  Ok "Espaço livre: $livre GB"

  Titulo 'WSL2'
  if (-not (WslModerno)) {
    Aviso 'WSL2 não encontrado ou antigo. Tentando atualizar...'
    & wsl.exe --update 2>$null | Out-Null
  }
  if (-not (WslModerno)) {
    Aviso 'O Windows vai pedir permissão de administrador para ativar o WSL2.'
    $p = Start-Process powershell.exe -Verb RunAs -Wait -PassThru -ArgumentList @(
      '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Etapa', 'HabilitarWSL')
    if ($p.ExitCode -ne 0) { Parar 'Não consegui ativar o WSL2 (permissão negada ou erro do Windows).' }
    # Retoma sozinho depois do reinício, no próximo login deste usuário.
    $retomar = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Porta $Porta"
    Set-ItemProperty -Path $ChaveRetomar -Name 'ADV-Instalacao' -Value $retomar
    Write-Host ''
    Write-Host 'O WSL2 foi ativado. O Windows precisa reiniciar; depois do login, a instalação continua sozinha.' -ForegroundColor Yellow
    if ((Read-Host 'Reiniciar agora? (S/N)') -match '^[sS]') { Stop-Transcript | Out-Null; Restart-Computer -Force; exit 0 }
    Write-Host 'Reinicie quando puder; a instalação continua depois do login.'
    return
  }
  Remove-ItemProperty -Path $ChaveRetomar -Name 'ADV-Instalacao' -ErrorAction SilentlyContinue
  & wsl.exe --set-default-version 2 2>$null | Out-Null
  Ok 'WSL2 pronto'

  Titulo "Distribuição $Distro (Alpine)"
  if (DistroExiste) {
    Ok "Já existe: atualizando (os dados do escritório ficam no Docker e não são apagados)"
  } else {
    $origem = "https://dl-cdn.alpinelinux.org/alpine/latest-stable/releases/$arq"
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $yaml = Join-Path $Base 'latest-releases.yaml'
    try { Invoke-WebRequest -UseBasicParsing "$origem/latest-releases.yaml" -OutFile $yaml -ErrorAction Stop }
    catch { Parar "Sem acesso ao site do Alpine ($origem). Confira a internet e rode de novo." }
    # Cada versão é um bloco começado por "-": pega o do minirootfs (arquivo e SHA-256 oficiais).
    $blocos = (Get-Content -Raw $yaml) -split "(?m)^-\s*$"
    $mini = $blocos | Where-Object { $_ -match '(?m)^\s*flavor:\s*alpine-minirootfs\s*$' } | Select-Object -First 1
    if (-not $mini -or $mini -notmatch '(?m)^\s*file:\s*(\S+)\s*$') { Parar 'Não achei o Alpine minirootfs na lista oficial.' }
    $arquivo = $Matches[1]
    if ($mini -notmatch '(?m)^\s*sha256:\s*([0-9a-fA-F]{64})\s*$') { Parar 'A lista oficial do Alpine veio sem o SHA-256.' }
    $sha = $Matches[1].ToUpper()
    $tar = Join-Path $Base $arquivo
    Write-Host "  Baixando $arquivo (cerca de 3 MB)..."
    try { Invoke-WebRequest -UseBasicParsing "$origem/$arquivo" -OutFile $tar -ErrorAction Stop }
    catch { Parar "Falhou o download do Alpine: $($_.Exception.Message)" }
    $confere = (Get-FileHash -Algorithm SHA256 $tar).Hash
    if ($confere -ne $sha) { Remove-Item $tar -Force; Parar "O arquivo do Alpine não confere com o SHA-256 oficial (baixado: $confere). Nada foi instalado." }
    Ok "SHA-256 conferido ($arquivo)"
    New-Item -ItemType Directory -Force -Path $PastaWsl | Out-Null
    & wsl.exe --import $Distro $PastaWsl $tar --version 2
    if ($LASTEXITCODE -ne 0) { Parar 'O WSL não importou o Alpine. Se o erro falar de virtualização ou Hyper-V, reinicie o Windows e rode de novo.' }
    Remove-Item $tar, $yaml -Force -ErrorAction SilentlyContinue
    Ok "Distribuição $Distro criada em $PastaWsl"
  }

  Titulo 'Preparando o Alpine e o Docker'
  & wsl.exe -d $Distro -u root --cd $Raiz -- sh windows/preparar-alpine.sh
  if ($LASTEXITCODE -ne 0) { Parar 'A preparação do Alpine falhou (veja as mensagens acima).' }
  # O [boot] do wsl.conf só vale num início novo da distribuição.
  & wsl.exe --terminate $Distro | Out-Null
  if ((NoAdv /usr/local/sbin/adv-iniciar-docker) -ne 0) { Parar 'O Docker não subiu depois de reiniciar a distribuição.' }
  Ok 'Docker sobe sozinho a cada início do WSL'

  Titulo "Copiando o projeto para $Projeto (Linux, mais rápido que a pasta do Windows)"
  & wsl.exe -d $Distro -u root --cd $Raiz -- sh windows/copiar-projeto.sh $Projeto
  if ($LASTEXITCODE -ne 0) { Parar 'Falhou a cópia do projeto.' }
  Ok 'Projeto copiado (o .env e os dados existentes ficam)'

  Titulo 'Instalando o painel (pede a senha da advogada na primeira vez)'
  # Atualização: mantém a porta já configurada no .env, a não ser que -Porta tenha sido passado.
  $portaUsar = $Porta
  if (-not $PSBoundParameters.ContainsKey('Porta') -and (NoAdvQuieto test -f "$Projeto/.env") -eq 0) { $portaUsar = PortaDoPainel }
  & wsl.exe -d $Distro -u root --cd $Projeto -- env "ADV_PORTA=$portaUsar" bash scripts/instalar-wsl.sh
  if ($LASTEXITCODE -ne 0) { Parar 'O instalador do painel falhou (veja as mensagens acima).' }

  Titulo 'Atalho na área de trabalho'
  Copy-Item -Force (Join-Path $PSScriptRoot 'iniciar-adv.ps1') (Join-Path $Base 'iniciar-adv.ps1')
  $ws = New-Object -ComObject WScript.Shell
  $lnk = $ws.CreateShortcut($Atalho)
  $lnk.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $Base 'iniciar-adv.ps1')`""
  $lnk.WorkingDirectory = $Base
  $icone = Join-Path $Raiz 'windows\adv.ico'
  $lnk.IconLocation = if (Test-Path $icone) { $icone } else { "$env:SystemRoot\System32\shell32.dll,13" }
  $lnk.Description = 'Liga o painel do ADV (WSL + Docker) e abre o navegador'
  $lnk.Save()
  Ok "Atalho: $Atalho"

  $codigo = [int](Validar)
  if ($codigo -eq 0) {
    $p = PortaDoPainel
    Write-Host ''
    Write-Host "Pronto. Use o atalho 'ADV - Painel' na área de trabalho (ou abra http://localhost:$p)." -ForegroundColor Green
    Write-Host 'Usuário: advogada   Senha: a que você definiu.'
  }
  }  # fim do else (instalação)
} catch {
  $codigo = 1
  Write-Host ''
  Write-Host "ERRO: $($_.Exception.Message)" -ForegroundColor Red
} finally {
  try { Stop-Transcript | Out-Null } catch { }
  Write-Host ''
  Write-Host "Registro desta execução: $Log"
  Read-Host 'Pressione Enter para fechar' | Out-Null
}
exit $codigo

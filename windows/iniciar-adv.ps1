# Atalho "ADV - Painel" da área de trabalho: liga o Linux (WSL), o Docker e o painel, e abre o navegador.
# Instalado em %LOCALAPPDATA%\ADV pelo windows/instalar-adv.ps1. Pode clicar mais de uma vez: só liga o que estiver
# desligado. Sem senha e sem chave aqui.
$ErrorActionPreference = 'Continue'
$env:WSL_UTF8 = '1'
$Distro = 'ADV'
$Projeto = '/opt/adv-docker'
$Log = Join-Path $env:LOCALAPPDATA 'ADV\iniciar.log'

function Registrar([string] $t) { Add-Content -Path $Log -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $t) -ErrorAction SilentlyContinue }
function Avisar([string] $t) {
  Registrar "ERRO: $t"
  (New-Object -ComObject WScript.Shell).Popup("$t`n`nPara conferir tudo: rode Instalar-ADV.cmd -SoValidar (na pasta do pacote).`nRegistro: $Log", 0, 'ADV', 16) | Out-Null
  exit 1
}

$lista = (& wsl.exe -l -q 2>$null | Out-String) -replace "`0", ''
if (-not (($lista -split "`r?`n") | Where-Object { $_.Trim() -eq $Distro })) { Avisar 'O ADV não está instalado neste usuário do Windows. Rode Instalar-ADV.cmd.' }

# O WSL desliga a distribuição quando nenhum programa do Windows a usa. Um processo escondido a mantém ligada
# enquanto o Windows estiver aberto (um só: procura pela marca adv-manter-vivo).
$vivo = Get-CimInstance Win32_Process -Filter "Name='wsl.exe'" | Where-Object { $_.CommandLine -like '*adv-manter-vivo*' }
if (-not $vivo) {
  Start-Process wsl.exe -WindowStyle Hidden -ArgumentList "-d $Distro -u root -- sh -c `"tail -f /dev/null`" adv-manter-vivo"
  Registrar 'Linux ligado'
}

& wsl.exe -d $Distro -u root -- /usr/local/sbin/adv-iniciar-docker 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { Avisar 'O Docker não subiu dentro do Linux.' }

& wsl.exe -d $Distro -u root --cd $Projeto -- docker compose up -d adv 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { Avisar 'O painel não subiu (docker compose up).' }

$porta = ((& wsl.exe -d $Distro -u root -- sh -c ". $Projeto/.env 2>/dev/null; echo `${ADV_PORTA:-8787}" 2>$null | Out-String) -replace "`0", '').Trim()
if ($porta -notmatch '^\d+$') { $porta = '8787' }
$url = "http://localhost:$porta"

# Espera o painel responder (até 2 minutos: na primeira vez depois de ligar o computador, o Docker demora).
for ($i = 0; $i -lt 60; $i++) {
  try {
    if ((Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "$url/entrar").StatusCode -eq 200) {
      Registrar "Painel no ar em $url"
      Start-Process $url
      exit 0
    }
  } catch { }
  Start-Sleep -Seconds 2
}
Avisar "O painel não respondeu em $url depois de 2 minutos."

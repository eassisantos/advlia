# Instala as automações do ADV no Agendador de Tarefas do Windows (pasta \ADV\), nos mesmos horários dos timers do
# Linux (ferramentas/agendamento/LEIA-ME.md; referência windows). Rodar na conta do Windows que usa o escritório.
#   powershell -ExecutionPolicy Bypass -File ferramentas\agendamento\instalar-windows.ps1            vigia + backup + servidor
#   powershell -ExecutionPolicy Bypass -File ferramentas\agendamento\instalar-windows.ps1 -ComLia   + Lia no WhatsApp
#   powershell -ExecutionPolicy Bypass -File ferramentas\agendamento\instalar-windows.ps1 -Remover   desliga e remove
# Não pede administrador: as tarefas rodam como o usuário, com a sessão aberta. Com -ComLia (Lote D): instala a
# dependência da Lia (npm ci em whatsapp\servico) e agenda os lembretes do WhatsApp às 9h (adv servidor lembretes); o
# túnel HTTPS (Tailscale Funnel, só /webhook) é à parte: INSTALAR-WINDOWS.md, "WhatsApp (Lia)". A tarefa "servidor" liga o servidor do escritório (painel web com
# o executor e, com o WhatsApp pronto, a Lia: adv servidor --fundo) ao entrar no Windows; se o Windows recusar a tarefa
# ao entrar sem administrador, vira um atalho na pasta Inicializar do usuário.
param([switch]$Remover, [switch]$ComLia)
$ErrorActionPreference = 'Stop'
$Pasta = '\ADV\'
$Tarefas = 'vigia-intimacoes', 'vigia-movimentos', 'vigia-prazos', 'vigia-direitos', 'backup'

if ($Remover) {
  foreach ($t in $Tarefas + 'lembretes' + 'servidor') { Unregister-ScheduledTask -TaskPath $Pasta -TaskName $t -Confirm:$false -ErrorAction SilentlyContinue }
  Remove-Item (Join-Path ([Environment]::GetFolderPath('Startup')) 'ADV servidor.lnk') -ErrorAction SilentlyContinue
  $n = (Get-Command node -ErrorAction SilentlyContinue).Source
  if ($n) { & $n (Join-Path (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path 'ferramentas\adv.mjs') servidor parar 2>$null }
  Write-Host 'Automações do ADV removidas.'
  exit 0
}

$Raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Adv = Join-Path $Raiz 'ferramentas\adv.mjs'
$Node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $Node) { throw 'Node não encontrado no Path. Instale o Node 22 ou mais novo (winget install OpenJS.NodeJS.LTS).' }
& $Node $Adv config | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'adv não responde: confira a instalação (node ferramentas\adv.mjs doutor).' }
if ((& $Node $Adv config) -match '^Backup: —') { Write-Host 'Aviso: backup sem destino. Configure: node ferramentas\adv.mjs config --backup <pasta em outro disco>' }

$Dias = 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'
function Acao([string]$argumentos) { New-ScheduledTaskAction -Execute $Node -Argument "`"$Adv`" $argumentos" -WorkingDirectory $Raiz }
$Ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 30) -MultipleInstances IgnoreNew

# Intimações: dias úteis, de hora em hora, 7h05 a 20h05.
$intim = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $Dias -At '07:05'
$rep = New-ScheduledTaskTrigger -Once -At '07:05' -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration (New-TimeSpan -Hours 13 -Minutes 1)
$intim.Repetition = $rep.Repetition
$Plano = [ordered]@{
  'vigia-intimacoes' = @{ Gatilhos = @($intim); Args = 'vigia intimacoes --notificar' }
  'vigia-movimentos' = @{ Gatilhos = @(New-ScheduledTaskTrigger -Daily -At '06:40'); Args = 'vigia movimentos --notificar' }
  'vigia-prazos'     = @{ Gatilhos = @('08:00', '12:00', '16:00' | ForEach-Object { New-ScheduledTaskTrigger -Weekly -DaysOfWeek $Dias -At $_ }); Args = 'vigia prazos --notificar' }
  'vigia-direitos'   = @{ Gatilhos = @(New-ScheduledTaskTrigger -Weekly -DaysOfWeek $Dias -At '07:10'); Args = 'vigia direitos --notificar' }
  'backup'           = @{ Gatilhos = @(New-ScheduledTaskTrigger -Daily -At '22:30'); Args = 'backup --notificar' }
}
foreach ($nome in $Plano.Keys) {
  $p = $Plano[$nome]
  Register-ScheduledTask -TaskPath $Pasta -TaskName $nome -Action (Acao $p.Args) -Trigger $p.Gatilhos -Settings $Ajustes `
    -Description "ADV: $($p.Args)" -Force | Out-Null
}
# Servidor do escritório: ao entrar no Windows (adv servidor --fundo liga sem janela e a tarefa termina).
try {
  Register-ScheduledTask -TaskPath $Pasta -TaskName 'servidor' -Action (Acao 'servidor --fundo') `
    -Trigger (New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME") -Settings $Ajustes `
    -Description 'ADV: servidor do escritório (painel web, executor e Lia)' -Force -ErrorAction Stop | Out-Null
} catch {
  $lnk = Join-Path ([Environment]::GetFolderPath('Startup')) 'ADV servidor.lnk'
  $sh = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
  $sh.TargetPath = $Node; $sh.Arguments = "`"$Adv`" servidor --fundo"; $sh.WorkingDirectory = $Raiz; $sh.WindowStyle = 7
  $sh.Description = 'ADV: servidor do escritório'; $sh.Save()
  Write-Host "Servidor do escritório: o Windows não aceitou a tarefa ao entrar sem administrador; ficou o atalho $lnk."
}
# Lia no WhatsApp (Lote D): a dependência e os lembretes das 9h. A Lia sobe com o servidor quando as chaves e a
# configuração do atendimento estão prontas (adv servidor --seco diz o que falta).
if ($ComLia) {
  $Servico = Join-Path $Raiz 'whatsapp\servico'
  $Npm = (Get-Command npm -ErrorAction SilentlyContinue).Source
  if (-not $Npm) { throw 'npm não encontrado no Path (vem com o Node): reinstale o Node 22 ou mais novo.' }
  Push-Location $Servico
  try { & $Npm ci --omit=dev --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { throw 'npm ci falhou em whatsapp\servico.' } } finally { Pop-Location }
  Register-ScheduledTask -TaskPath $Pasta -TaskName 'lembretes' -Action (Acao 'servidor lembretes') -Trigger (New-ScheduledTaskTrigger -Daily -At '09:00') `
    -Settings $Ajustes -Description 'ADV: lembretes do WhatsApp (adv servidor lembretes)' -Force | Out-Null
  & $Node $Adv servidor parar 2>$null | Out-Null
}
& $Node $Adv servidor --fundo
if ($ComLia) { & $Node $Adv servidor --seco }
Write-Host 'Automações ligadas. Próximas execuções:'
Get-ScheduledTask -TaskPath $Pasta | Get-ScheduledTaskInfo | Select-Object TaskName, NextRunTime | Format-Table -AutoSize
Write-Host "Rodar agora: Start-ScheduledTask -TaskPath '$Pasta' -TaskName vigia-intimacoes. Remover: ... instalar-windows.ps1 -Remover"

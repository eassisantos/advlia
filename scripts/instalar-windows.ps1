# Instala (ou atualiza) o plugin ADV no Claude Code do Windows. Equivale a scripts/instalar-em-conta.sh.
#   powershell -ExecutionPolicy Bypass -File scripts\instalar-windows.ps1
# Confere o que o ADV precisa (Node 22+, Claude Code nativo, Git para Windows, Poppler), registra o marketplace
# adv-local e instala ou atualiza o plugin. Não instala programas sozinho: diz o comando do winget de cada um.
$ErrorActionPreference = 'Stop'
$Raiz = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (-not (Test-Path (Join-Path $Raiz '.claude-plugin\marketplace.json'))) { throw "marketplace.json não encontrado em $Raiz" }

function Tem([string]$cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
$faltam = @()
if (-not (Tem 'node')) { $faltam += 'Node 22 ou mais novo: winget install OpenJS.NodeJS.LTS' }
else {
  $v = [int]((& node -p 'process.versions.node.split(".")[0]'))
  if ($v -lt 22) { $faltam += "Node $v é antigo: precisa do 22 ou mais novo (winget upgrade OpenJS.NodeJS.LTS)" }
}
if (-not (Tem 'claude')) { $faltam += 'Claude Code: irm https://claude.ai/install.ps1 | iex' }
elseif (-not (Tem 'claude.exe')) { Write-Host 'Aviso: só achei o claude do npm. O painel web roda a equipe pelo claude.exe nativo: irm https://claude.ai/install.ps1 | iex' }
if (-not (Tem 'git')) { $faltam += 'Git para Windows (o Claude Code usa o Git Bash): winget install Git.Git' }
if ($faltam.Count) { Write-Host 'Falta instalar:'; $faltam | ForEach-Object { Write-Host "  - $_" }; Write-Host 'Instale, abra um terminal novo e rode de novo.'; exit 1 }
if (-not (Tem 'pdftotext')) { Write-Host 'Recomendado: Poppler, para ler o CNIS em PDF (winget install oschwartz10612.Poppler).' }
if (-not (Tem 'tesseract')) { Write-Host 'Recomendado: Tesseract, para ler documento fotografado (winget install UB-Mannheim.TesseractOCR).' }

# Marketplace: adiciona na primeira vez; depois só atualiza. Plugin: instala ou atualiza.
# Se o adv-local aponta para outra pasta (pacote novo descompactado em outro lugar), troca para esta: o "update" só relê
# a pasta antiga (07/12/2026).
$atual = $null
try { $atual = ((& claude plugin marketplace list --json 2>$null) | ConvertFrom-Json | Where-Object { $_.name -eq 'adv-local' }).path } catch { }
if ($atual -and ((Resolve-Path $atual -ErrorAction SilentlyContinue).Path -eq (Resolve-Path $Raiz).Path)) { & claude plugin marketplace update adv-local }
else {
  if ($atual) { Write-Host "adv-local apontava para $atual; passa a apontar para $Raiz"; & claude plugin marketplace remove adv-local }
  & claude plugin marketplace add $Raiz
}
if ((& claude plugin list 2>$null) -match 'adv@adv-local') { & claude plugin update adv@adv-local }
else { & claude plugin install adv@adv-local }

& node (Join-Path $Raiz 'ferramentas\adv.mjs') doutor
Write-Host ''
Write-Host 'Pronto. Próximos passos (INSTALAR-WINDOWS.md):'
Write-Host "  node `"$Raiz\ferramentas\adv.mjs`" config --oab <número>/<UF> --advogado `"Nome que assina`" --escritorio <pasta do escritório>"
Write-Host "  node `"$Raiz\ferramentas\adv.mjs`" indices atualizar"
Write-Host '  Abra o Claude Code e digite /adv (painel web) ou "ADV, verificar".'

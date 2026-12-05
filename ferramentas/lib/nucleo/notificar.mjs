// Aviso na área de trabalho (vigia e backup com --notificar), em cada sistema; silencioso se não der.
// Linux: notify-send. Windows: notificação do Windows pelo PowerShell (o texto vai por variável de ambiente, nunca
// dentro do script, para nada do aviso virar comando). macOS: osascript, com o texto como argumento.
import { spawnSync } from 'node:child_process';

const TOAST = [
  "$ErrorActionPreference='Stop'",
  '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime] | Out-Null',
  '[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType=WindowsRuntime] | Out-Null',
  '$x = New-Object Windows.Data.Xml.Dom.XmlDocument',
  "$x.LoadXml('<toast><visual><binding template=\"ToastGeneric\"><text/><text/></binding></visual></toast>')",
  '$t = $x.GetElementsByTagName("text")',
  '$t.Item(0).AppendChild($x.CreateTextNode($env:ADV_AVISO_TITULO)) | Out-Null',
  '$t.Item(1).AppendChild($x.CreateTextNode($env:ADV_AVISO_CORPO)) | Out-Null',
  // AppUserModelID do PowerShell: aparece sem precisar registrar um app.
  "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe').Show([Windows.UI.Notifications.ToastNotification]::new($x))",
].join('; ');

/** Monta o comando do aviso para o sistema (exportado para o teste). */
export function comandoDoAviso(titulo, corpo, { urgente = false, plataforma = process.platform } = {}) {
  if (plataforma === 'win32') {
    return { cmd: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', TOAST],
      env: { ADV_AVISO_TITULO: titulo, ADV_AVISO_CORPO: corpo } };
  }
  if (plataforma === 'darwin') {
    return { cmd: 'osascript', args: ['-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv)', '-e', 'end run', titulo, corpo], env: {} };
  }
  return { cmd: 'notify-send', args: ['--app-name=ADV', `--urgency=${urgente ? 'critical' : 'normal'}`, titulo, corpo], env: {} };
}

export function notificar(titulo, corpo, opcoes = {}) {
  const { cmd, args, env } = comandoDoAviso(titulo, corpo, opcoes);
  try { spawnSync(cmd, args, { timeout: 10_000, windowsHide: true, env: { ...process.env, ...env } }); } catch { /* sem aviso */ }
}

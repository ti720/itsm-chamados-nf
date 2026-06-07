/**
 * deviceCollector.js
 * Coleta informações técnicas do dispositivo via APIs do browser.
 * Limitações: browsers não permitem acesso a hardware real (MAC, serial, etc.)
 * O máximo coletável sem agente instalado está implementado abaixo.
 */

export async function collectBrowserDeviceInfo(user) {
  const nav = navigator;
  const ua = nav.userAgent;

  // OS detection from user agent
  const getOS = () => {
    if (/Windows NT 10/.test(ua)) return 'Windows 10/11';
    if (/Windows NT 6.3/.test(ua)) return 'Windows 8.1';
    if (/Windows NT 6.1/.test(ua)) return 'Windows 7';
    if (/Mac OS X/.test(ua)) return `macOS ${ua.match(/Mac OS X ([^)]+)/)?.[1]?.replace(/_/g, '.') || ''}`;
    if (/Linux/.test(ua) && !/Android/.test(ua)) return 'Linux';
    if (/Android/.test(ua)) return `Android ${ua.match(/Android ([^;)]+)/)?.[1] || ''}`;
    if (/iPhone|iPad/.test(ua)) return `iOS ${ua.match(/OS ([^;)]+)/)?.[1]?.replace(/_/g, '.') || ''}`;
    return 'Não identificado';
  };

  // Browser detection
  const getBrowser = () => {
    if (/Edg\//.test(ua)) return `Microsoft Edge ${ua.match(/Edg\/([^\s]+)/)?.[1] || ''}`;
    if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) return `Google Chrome ${ua.match(/Chrome\/([^\s]+)/)?.[1] || ''}`;
    if (/Firefox\//.test(ua)) return `Mozilla Firefox ${ua.match(/Firefox\/([^\s]+)/)?.[1] || ''}`;
    if (/Safari\//.test(ua) && !/Chrome/.test(ua)) return `Safari ${ua.match(/Version\/([^\s]+)/)?.[1] || ''}`;
    return 'Não identificado';
  };

  // Device type
  const getDeviceType = () => {
    if (/Mobi|Android|iPhone/.test(ua)) return 'mobile';
    if (/iPad|Tablet/.test(ua)) return 'tablet';
    return 'desktop';
  };

  // Screen info
  const screen_info = `${window.screen.width}x${window.screen.height} (${window.devicePixelRatio}x DPI)`;

  // CPU cores (approximate, available in modern browsers)
  const cpu_cores = nav.hardwareConcurrency || 'Não identificado';

  // RAM approximate (available in some browsers)
  const ram_gb = nav.deviceMemory ? `~${nav.deviceMemory} GB` : 'Não identificado';

  // Language
  const language = nav.language || nav.languages?.[0] || 'Não identificado';

  // Online status
  const online = nav.onLine;

  // Connection info
  const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
  const network_type = conn?.effectiveType || conn?.type || 'Não identificado';
  const network_downlink = conn?.downlink ? `${conn.downlink} Mbps` : 'Não identificado';

  // Timezone
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  // Platform (more detailed)
  const platform = nav.platform || 'Não identificado';

  // Touch support
  const touch_support = ('ontouchstart' in window || nav.maxTouchPoints > 0) ? 'Sim' : 'Não';

  // Cookies enabled
  const cookies_enabled = nav.cookieEnabled ? 'Sim' : 'Não';

  // Try to get approximate IP via a public API (non-blocking)
  let public_ip = 'Não identificado';
  try {
    const resp = await Promise.race([
      fetch('https://api.ipify.org?format=json').then(r => r.json()),
      new Promise((_, rej) => setTimeout(rej, 3000))
    ]);
    public_ip = resp?.ip || 'Não identificado';
  } catch {
    // silently fail
  }

  return {
    collected_at: new Date().toISOString(),
    user_name: user?.full_name || 'Não identificado',
    user_email: user?.email || 'Não identificado',
    user_sector: user?.sector || 'Não identificado',
    operating_system: getOS(),
    browser: getBrowser(),
    device_type: getDeviceType(),
    platform,
    screen_resolution: screen_info,
    cpu_cores: String(cpu_cores),
    ram_approx: ram_gb,
    language,
    timezone,
    network_status: online ? 'Online' : 'Offline',
    network_type,
    network_downlink,
    touch_support,
    cookies_enabled,
    public_ip,
    user_agent: ua,
  };
}

/**
 * Gera o script PowerShell que o técnico pode executar localmente
 * para coletar dados completos e importar no inventário.
 */
export function generatePowerShellScript(serverEndpoint = 'https://SEU-SERVIDOR/api/asset-agent') {
  return `# ============================================================
# NORTFILM Asset Agent - Script de Coleta Windows
# Execute como Administrador no PowerShell
# ============================================================

$ErrorActionPreference = "SilentlyContinue"

Write-Host "Coletando informacoes do equipamento..." -ForegroundColor Cyan

# Sistema e Hardware
$cs = Get-WmiObject Win32_ComputerSystem
$os = Get-WmiObject Win32_OperatingSystem
$cpu = Get-WmiObject Win32_Processor | Select-Object -First 1
$bios = Get-WmiObject Win32_BIOS
$ram = [math]::Round($cs.TotalPhysicalMemory / 1GB, 1)

# Discos
$disks = Get-WmiObject Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object {
  "$($_.DeviceID) Total:$([math]::Round($_.Size/1GB,1))GB Livre:$([math]::Round($_.FreeSpace/1GB,1))GB"
}

# Rede
$adapters = Get-WmiObject Win32_NetworkAdapterConfiguration -Filter "IPEnabled=True" | ForEach-Object {
  "IP:$($_.IPAddress[0]) MAC:$($_.MACAddress) GW:$($_.DefaultIPGateway[0])"
}

# Usuario logado
$loggedUser = (Get-WmiObject Win32_ComputerSystem).UserName

# Software instalado (top 30)
$software = Get-WmiObject Win32_Product | Select-Object -First 30 Name, Version | ForEach-Object {
  "$($_.Name) v$($_.Version)"
}

# Montar objeto JSON
$data = @{
  hostname        = $env:COMPUTERNAME
  serial_number   = $bios.SerialNumber.Trim()
  brand           = $cs.Manufacturer.Trim()
  model           = $cs.Model.Trim()
  processor       = $cpu.Name.Trim()
  cpu_cores       = "$($cpu.NumberOfCores) nucleos / $($cpu.NumberOfLogicalProcessors) threads"
  ram             = "$\{ram} GB"
  operating_system= "$($os.Caption) $($os.OSArchitecture)"
  os_version      = $os.Version
  disks           = ($disks -join " | ")
  network         = ($adapters -join " | ")
  logged_user     = $loggedUser
  domain          = $env:USERDOMAIN
  install_date    = $os.ConvertToDateTime($os.InstallDate).ToString("yyyy-MM-dd")
  uptime_hours    = [math]::Round(($os.ConvertToDateTime($os.LocalDateTime) - $os.ConvertToDateTime($os.LastBootUpTime)).TotalHours, 1)
  software_list   = ($software -join "; ")
  collected_at    = (Get-Date -Format "yyyy-MM-dd HH:mm:ss")
} | ConvertTo-Json

Write-Host ""
Write-Host "===== DADOS COLETADOS (copie e cole no sistema) =====" -ForegroundColor Green
Write-Host $data
Write-Host "=====================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Cole os dados acima na pagina de Descoberta do Inventario TI." -ForegroundColor Yellow

# Opcional: enviar automaticamente para o servidor
# Invoke-RestMethod -Uri "${serverEndpoint}" -Method Post -Body $data -ContentType "application/json"
`;
}

/**
 * Gera script Bash para Linux
 */
export function generateBashScript() {
  return `#!/bin/bash
# ============================================================
# NORTFILM Asset Agent - Script de Coleta Linux
# Execute como root ou com sudo
# ============================================================

echo "Coletando informacoes do equipamento..."

HOSTNAME=$(hostname)
OS=$(cat /etc/os-release | grep PRETTY_NAME | cut -d= -f2 | tr -d '"')
KERNEL=$(uname -r)
ARCH=$(uname -m)
CPU=$(grep "model name" /proc/cpuinfo | head -1 | cut -d: -f2 | xargs)
CPU_CORES=$(nproc)
RAM_GB=$(free -g | awk '/Mem:/{print $2}')
DISK=$(df -h / | awk 'NR==2{print "Total:"$2" Livre:"$4}')
IP=$(hostname -I | awk '{print $1}')
MAC=$(ip link show | awk '/ether/{print $2}' | head -1)
GW=$(ip route | awk '/default/{print $3}' | head -1)
UPTIME=$(uptime -p)
SERIAL=$(dmidecode -s system-serial-number 2>/dev/null || echo "N/A")
MANUFACTURER=$(dmidecode -s system-manufacturer 2>/dev/null || echo "N/A")
MODEL=$(dmidecode -s system-product-name 2>/dev/null || echo "N/A")
LOGGED_USER=$(who | head -1 | awk '{print $1}')

echo ""
echo "===== DADOS COLETADOS ====="
echo '{
  "hostname": "'$HOSTNAME'",
  "operating_system": "'$OS' '$ARCH'",
  "kernel": "'$KERNEL'",
  "processor": "'$CPU'",
  "cpu_cores": "'$CPU_CORES' nucleos",
  "ram": "'$RAM_GB' GB",
  "disks": "'$DISK'",
  "ip_address": "'$IP'",
  "mac_address": "'$MAC'",
  "gateway": "'$GW'",
  "uptime": "'$UPTIME'",
  "serial_number": "'$SERIAL'",
  "brand": "'$MANUFACTURER'",
  "model": "'$MODEL'",
  "logged_user": "'$LOGGED_USER'",
  "collected_at": "'$(date +%Y-%m-%dT%H:%M:%S)'"
}'
echo "==========================="
echo "Cole os dados acima na pagina de Descoberta do Inventario TI."
`;
}
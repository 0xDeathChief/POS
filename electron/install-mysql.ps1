param(
    [string]$CallerUser = ""
)

$ErrorActionPreference = "Stop"

# Windows PowerShell 5.1 is extremely slow at downloads/extraction when the
# progress bar is enabled (a 250 MB ZIP can take 10+ minutes instead of seconds).
$ProgressPreference = "SilentlyContinue"

# A fresh Windows 10 PC may not use TLS 1.2 by default, which breaks downloads.
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
}
catch { }

$ServiceName = "AirDeskMySQL"
$Port = 3306
$Version = "8.4.13"

$InstallDir = Join-Path $env:ProgramFiles "AirDesk POS\MySQL"
$DataDir = Join-Path $env:ProgramData "AirDesk POS\MySQL"
$ConfigDir = Join-Path $env:ProgramData "AirDesk POS"

$ConfigFile = Join-Path $ConfigDir "my.ini"
$InitConfigFile = Join-Path $ConfigDir "mysql-init.ini"
$LogFile = Join-Path $ConfigDir "mysql-install.log"
$InitializeOutput = Join-Path $ConfigDir "mysql-initialize.log"

# cdn.mysql.com only keeps the newest releases in /Downloads/.
# Older releases move to /archives/, so both locations are tried.
$DownloadUrls = @(
    "https://cdn.mysql.com/Downloads/MySQL-8.4/mysql-$Version-winx64.zip",
    "https://cdn.mysql.com/archives/mysql-8.4/mysql-$Version-winx64.zip",
    "https://dev.mysql.com/get/Downloads/MySQL-8.4/mysql-$Version-winx64.zip"
)
$ExpectedMD5 = "7b94489d5524dea9b27097068bea25a8"

$VCRedistUrl = "https://aka.ms/vc14/vc_redist.x64.exe"

$TempDir = Join-Path $env:TEMP "AirDeskMySQLSetup"

# Track what THIS run created, so a failed run can be rolled back cleanly.
$installDirCreated = $false
$dataDirCreated = $false
$serviceRegistered = $false

function Write-SetupLog {
    param([string]$Message)

    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $line = "[$timestamp] $Message"

    try {
        Add-Content -Path $LogFile -Value $line
    }
    catch { }

    Write-Host $line
}

function Test-Administrator {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)

    return $principal.IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator
    )
}

# Run a native program safely under Windows PowerShell 5.1.
# With $ErrorActionPreference = "Stop", ANY stderr output from a native command
# redirected with 2>&1 is turned into a terminating error. mysqld writes its
# normal log output to stderr, so it must be run with "Continue".
function Invoke-Native {
    param(
        [string]$FilePath,
        [string[]]$Arguments
    )

    $previous = $ErrorActionPreference
    $ErrorActionPreference = "Continue"

    try {
        $output = & $FilePath @Arguments 2>&1 | ForEach-Object { $_.ToString() }
        $code = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previous
    }

    return [pscustomobject]@{
        ExitCode = $code
        Output   = @($output | Where-Object { $_ -ne $null })
    }
}

function Get-VerifiedDownload {
    param(
        [string[]]$Urls,
        [string]$OutFile,
        [string]$Md5
    )

    foreach ($url in $Urls) {
        for ($attempt = 1; $attempt -le 2; $attempt++) {
            try {
                Write-SetupLog "Downloading $url (attempt $attempt)..."

                if (Test-Path $OutFile) {
                    Remove-Item $OutFile -Force
                }

                Invoke-WebRequest `
                    -Uri $url `
                    -OutFile $OutFile `
                    -UseBasicParsing `
                    -TimeoutSec 1800

                if (-not (Test-Path $OutFile)) {
                    throw "File was not created."
                }

                $actual = (Get-FileHash -Path $OutFile -Algorithm MD5).Hash.ToLowerInvariant()

                if ($actual -ne $Md5) {
                    Write-SetupLog "Checksum mismatch for $url (got $actual)."
                    break
                }

                Write-SetupLog "MySQL download verified."
                return $true
            }
            catch {
                Write-SetupLog "Download failed: $($_.Exception.Message)"
                Start-Sleep -Seconds 3
            }
        }
    }

    return $false
}

function Wait-ForPort {
    param(
        [int]$TcpPort,
        [int]$TimeoutSeconds = 120
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)

    while ((Get-Date) -lt $deadline) {
        $client = New-Object System.Net.Sockets.TcpClient

        try {
            $client.Connect("127.0.0.1", $TcpPort)
            $client.Close()
            return $true
        }
        catch {
            Start-Sleep -Seconds 2
        }
        finally {
            $client.Dispose()
        }
    }

    return $false
}

function Remove-PartialInstall {
    Write-SetupLog "Rolling back the incomplete MySQL installation..."

    try {
        if ($serviceRegistered -or (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue)) {
            $svc = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue

            if ($svc -and $svc.Status -ne "Stopped") {
                Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue

                try {
                    $svc.WaitForStatus(
                        [System.ServiceProcess.ServiceControllerStatus]::Stopped,
                        [TimeSpan]::FromSeconds(30)
                    )
                }
                catch { }
            }

            & sc.exe delete $ServiceName | Out-Null
        }
    }
    catch {
        Write-SetupLog "Could not remove the service: $($_.Exception.Message)"
    }

    $paths = @()

    if ($installDirCreated) { $paths += $InstallDir }
    if ($dataDirCreated) { $paths += $DataDir }

    $paths += $ConfigFile
    $paths += $InitConfigFile

    foreach ($path in $paths) {
        if (Test-Path $path) {
            try {
                Remove-Item -Path $path -Recurse -Force -ErrorAction Stop
            }
            catch {
                Write-SetupLog "Could not remove ${path}: $($_.Exception.Message)"
            }
        }
    }
}

# Preserve the original Windows user before requesting UAC.
if ([string]::IsNullOrWhiteSpace($CallerUser)) {
    $CallerUser = [Security.Principal.WindowsIdentity]::GetCurrent().Name
}

# Request administrator permission when needed.
if (-not (Test-Administrator)) {
    try {
        $arguments = @(
            "-NoProfile"
            "-ExecutionPolicy"
            "Bypass"
            "-File"
            "`"$PSCommandPath`""
            "-CallerUser"
            "`"$CallerUser`""
        )

        $process = Start-Process powershell.exe `
            -Verb RunAs `
            -ArgumentList ($arguments -join " ") `
            -Wait `
            -PassThru

        exit $process.ExitCode
    }
    catch {
        [Console]::Error.WriteLine("Administrator permission was not granted.")
        exit 1
    }
}

$exitCode = 0

try {
    # Create and protect the setup directory.
    New-Item -ItemType Directory -Path $ConfigDir -Force | Out-Null

    $currentUser = [Security.Principal.WindowsIdentity]::GetCurrent().Name

    $aclArguments = @(
        $ConfigDir
        "/inheritance:r"
        "/grant:r"
        "${currentUser}:(OI)(CI)F"
        "SYSTEM:(OI)(CI)F"
        "Administrators:(OI)(CI)F"
    )

    if ($CallerUser -ne $currentUser) {
        $aclArguments += "${CallerUser}:(OI)(CI)RX"
    }

    $aclResult = Invoke-Native -FilePath "icacls.exe" -Arguments $aclArguments

    if ($aclResult.ExitCode -ne 0) {
        throw "Could not secure the MySQL setup directory."
    }

    Write-SetupLog "Starting AirDesk MySQL installation."

    # Never overwrite an existing AirDesk installation.
    if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) {
        throw "AirDesk MySQL service already exists. Installation stopped."
    }

    if (Test-Path $InstallDir) {
        throw "MySQL installation directory already exists. Installation stopped."
    }

    if (Test-Path $DataDir) {
        throw "MySQL data directory already exists. Installation stopped."
    }

    # Check port 3306.
    $portOwner = Get-NetTCPConnection `
        -LocalPort $Port `
        -State Listen `
        -ErrorAction SilentlyContinue |
        Select-Object -First 1

    if ($portOwner) {
        throw "Port 3306 is already occupied. Existing services were not changed."
    }

    # Do not interfere with another MySQL installation.
    $mysqlServices = Get-CimInstance Win32_Service |
        Where-Object {
            $_.Name -match "mysql" -or
            $_.DisplayName -match "mysql"
        }

    if ($mysqlServices) {
        throw "An existing MySQL Windows service was detected. Installation stopped."
    }

    # MySQL + extraction needs roughly 1.5 GB of free space.
    $systemDrive = $env:SystemDrive.TrimEnd(":")
    $freeBytes = (Get-PSDrive -Name $systemDrive).Free

    if ($freeBytes -lt 3GB) {
        throw "Not enough free disk space. At least 3 GB is required on drive ${systemDrive}:."
    }

    New-Item -ItemType Directory -Path $TempDir -Force | Out-Null

    # Check Microsoft Visual C++ runtime.
    $runtimeKey = "HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64"

    $runtimeInstalled = $false

    if (Test-Path $runtimeKey) {
        $runtime = Get-ItemProperty $runtimeKey -ErrorAction SilentlyContinue
        $runtimeInstalled = ($runtime.Installed -eq 1)
    }

    # Install the x64 runtime if necessary.
    if (-not $runtimeInstalled) {
        Write-SetupLog "Downloading Microsoft Visual C++ Redistributable."

        $VCRedistFile = Join-Path $TempDir "vc_redist.x64.exe"

        Invoke-WebRequest `
            -Uri $VCRedistUrl `
            -OutFile $VCRedistFile `
            -UseBasicParsing

        if (-not (Test-Path $VCRedistFile)) {
            throw "Visual C++ Redistributable download failed."
        }

        # Verify Microsoft's digital signature.
        $signature = Get-AuthenticodeSignature -FilePath $VCRedistFile

        if (
            $signature.Status -ne "Valid" -or
            $signature.SignerCertificate.Subject -notmatch "Microsoft"
        ) {
            throw "Visual C++ Redistributable signature verification failed."
        }

        Write-SetupLog "Microsoft digital signature verified."
        Write-SetupLog "Installing Visual C++ Redistributable."

        $vcProcess = Start-Process `
            -FilePath $VCRedistFile `
            -ArgumentList "/install /quiet /norestart" `
            -Wait `
            -PassThru

        if ($vcProcess.ExitCode -notin @(0, 1638, 3010)) {
            throw "Visual C++ Redistributable installation failed. Exit code: $($vcProcess.ExitCode)"
        }

        if ($vcProcess.ExitCode -eq 3010) {
            Write-SetupLog "Visual C++ installed; a Windows restart is recommended but not required to continue."
        }

        Write-SetupLog "Visual C++ Redistributable installation completed."
    }
    else {
        Write-SetupLog "Visual C++ Redistributable already installed."
    }

    # Download and verify MySQL.
    Write-SetupLog "Downloading MySQL $Version..."

    $ZipFile = Join-Path $TempDir "mysql.zip"
    $ExtractDir = Join-Path $TempDir "extracted"

    $downloaded = Get-VerifiedDownload `
        -Urls $DownloadUrls `
        -OutFile $ZipFile `
        -Md5 $ExpectedMD5

    if (-not $downloaded) {
        throw "MySQL download failed. Check the internet connection, firewall or antivirus, then try again."
    }

    # Extract MySQL.
    Write-SetupLog "Extracting MySQL files..."

    if (Test-Path $ExtractDir) {
        Remove-Item -Path $ExtractDir -Recurse -Force
    }

    Expand-Archive `
        -Path $ZipFile `
        -DestinationPath $ExtractDir `
        -Force

    $ExtractedFolder = Get-ChildItem $ExtractDir -Directory |
        Select-Object -First 1

    if (-not $ExtractedFolder) {
        throw "MySQL ZIP extraction failed."
    }

    $InstallParent = Split-Path $InstallDir -Parent

    New-Item -ItemType Directory -Path $InstallParent -Force |
        Out-Null

    Move-Item `
        -Path $ExtractedFolder.FullName `
        -Destination $InstallDir

    $installDirCreated = $true

    $MysqlServer = Join-Path $InstallDir "bin\mysqld.exe"

    if (-not (Test-Path $MysqlServer)) {
        throw "MySQL server executable was not found."
    }

    Write-SetupLog "MySQL files installed."

    # Create database data directory.
    New-Item -ItemType Directory -Path $DataDir -Force |
        Out-Null

    $dataDirCreated = $true

    $BaseDirConfig = $InstallDir.Replace("\", "/")
    $DataDirConfig = $DataDir.Replace("\", "/")

    # mysqlx=OFF stops MySQL from also listening on port 33060 on all interfaces.
    $Config = @"
[mysqld]
basedir="$BaseDirConfig"
datadir="$DataDirConfig"
port=$Port
bind-address=127.0.0.1
mysqlx=OFF
default-storage-engine=InnoDB
character-set-server=utf8mb4
collation-server=utf8mb4_0900_ai_ci
"@

    Set-Content -Path $ConfigFile -Value $Config -Encoding ASCII

    $InitConfig = @"
[mysqld]
basedir="$BaseDirConfig"
datadir="$DataDirConfig"
"@

    Set-Content -Path $InitConfigFile -Value $InitConfig -Encoding ASCII

    Write-SetupLog "MySQL configuration created."

    # Initialize MySQL.
    Write-SetupLog "Initializing MySQL data directory..."

    $initResult = Invoke-Native -FilePath $MysqlServer -Arguments @(
        "--defaults-file=$InitConfigFile"
        "--initialize"
        "--console"
    )

    $initResult.Output | Out-File -FilePath $InitializeOutput -Encoding UTF8

    if ($initResult.ExitCode -ne 0) {
        throw "MySQL initialization failed (exit code $($initResult.ExitCode)). See mysql-initialize.log."
    }

    $TemporaryPasswordFound = Select-String `
        -Path $InitializeOutput `
        -Pattern "A temporary password is generated for root@localhost:" `
        -Quiet

    if (-not $TemporaryPasswordFound) {
        throw "MySQL initialized, but the temporary root password was not found."
    }

    Write-SetupLog "MySQL data directory initialized successfully."

    # Register the Windows service.
    Write-SetupLog "Registering AirDesk MySQL service..."

    $installResult = Invoke-Native -FilePath $MysqlServer -Arguments @(
        "--install"
        $ServiceName
        "--defaults-file=$ConfigFile"
    )

    if ($installResult.ExitCode -ne 0) {
        throw "Could not register the AirDesk MySQL service. $($installResult.Output -join ' ')"
    }

    $serviceRegistered = $true

    Set-Service -Name $ServiceName -StartupType Automatic

    # Start MySQL.
    Write-SetupLog "Starting MySQL service..."

    Start-Service -Name $ServiceName

    $service = Get-Service -Name $ServiceName

    $service.WaitForStatus(
        [System.ServiceProcess.ServiceControllerStatus]::Running,
        [TimeSpan]::FromSeconds(60)
    )

    Write-SetupLog "AirDesk MySQL service is running. Waiting for port $Port..."

    # "Running" does not mean "accepting connections". The first start can take a while.
    if (-not (Wait-ForPort -TcpPort $Port -TimeoutSeconds 120)) {
        throw "MySQL started but is not accepting connections on port $Port."
    }

    Write-SetupLog "MySQL is accepting connections."

    Write-SetupLog "MySQL installation completed successfully."
}
catch {
    $exitCode = 1

    Write-SetupLog "ERROR: $($_.Exception.Message)"

    try {
        Remove-PartialInstall
    }
    catch {
        Write-SetupLog "Rollback failed: $($_.Exception.Message)"
    }
}
finally {
    # Remove initialization-only configuration and temporary downloads.
    if (Test-Path $InitConfigFile) {
        Remove-Item -Path $InitConfigFile -Force -ErrorAction SilentlyContinue
    }

    if (Test-Path $TempDir) {
        Remove-Item -Path $TempDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}

exit $exitCode
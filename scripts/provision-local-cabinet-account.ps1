$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $repoRoot

$originalNodeEnv = $env:NODE_ENV
$originalProvisionFlag = $env:EMBER_LOCAL_PROVISIONING
if ($env:NODE_ENV -and $env:NODE_ENV -ne 'development') {
  throw 'Refusing to provision unless NODE_ENV is development.'
}
if (-not $env:NODE_ENV) { $env:NODE_ENV = 'development' }
$env:EMBER_LOCAL_PROVISIONING = '1'

$email = Read-Host 'Synthetic cabinet account email (must use example.test)'
$securePassword = Read-Host 'Account password (hidden; minimum 12 characters)' -AsSecureString
$passwordPointer = [IntPtr]::Zero
$password = $null
$process = $null

try {
  $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  $payload = @{ email = $email; password = $password } | ConvertTo-Json -Compress

  $startInfo = [System.Diagnostics.ProcessStartInfo]::new()
  $startInfo.FileName = 'node'
  $startInfo.ArgumentList.Add('scripts/provision-local-cabinet-account.mjs')
  $startInfo.WorkingDirectory = $repoRoot
  $startInfo.UseShellExecute = $false
  $startInfo.CreateNoWindow = $true
  $startInfo.RedirectStandardInput = $true
  $startInfo.RedirectStandardOutput = $true
  $startInfo.RedirectStandardError = $true

  $process = [System.Diagnostics.Process]::new()
  $process.StartInfo = $startInfo
  [void]$process.Start()
  $process.StandardInput.WriteLine($payload)
  $process.StandardInput.Close()
  $stdoutTask = $process.StandardOutput.ReadToEndAsync()
  $stderrTask = $process.StandardError.ReadToEndAsync()
  $process.WaitForExit()
  $stdout = $stdoutTask.GetAwaiter().GetResult()
  $stderr = $stderrTask.GetAwaiter().GetResult()
  $nodeExitCode = $process.ExitCode

  # Never allow the entered password to pass through child output, even if a
  # dependency unexpectedly includes it in an error message.
  if ($password) {
    $stdout = $stdout.Replace($password, '[REDACTED]')
    $stderr = $stderr.Replace($password, '[REDACTED]')
  }

  if ($stdout) { [Console]::Out.Write($stdout) }
  if ($nodeExitCode -ne 0) {
    [Console]::Error.WriteLine("Node provisioning process exited with code $nodeExitCode.")
    if ($stderr) {
      [Console]::Error.Write($stderr)
      if (-not $stderr.EndsWith([Environment]::NewLine)) { [Console]::Error.WriteLine() }
    }
    else {
      [Console]::Error.WriteLine('Node process stderr was empty.')
    }
    [Console]::Error.Flush()
    throw "Local account provisioning failed (Node exit code $nodeExitCode)."
  }
}
finally {
  if ($passwordPointer -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  }
  $password = $null
  $payload = $null
  $securePassword.Dispose()
  if ($process) { $process.Dispose() }
  if ($null -eq $originalProvisionFlag) { Remove-Item Env:EMBER_LOCAL_PROVISIONING -ErrorAction SilentlyContinue }
  else { $env:EMBER_LOCAL_PROVISIONING = $originalProvisionFlag }
  if ($null -eq $originalNodeEnv) { Remove-Item Env:NODE_ENV -ErrorAction SilentlyContinue }
  else { $env:NODE_ENV = $originalNodeEnv }
}

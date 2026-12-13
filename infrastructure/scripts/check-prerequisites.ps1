$ErrorActionPreference = "Continue"

$checks = @(
  @{ Name = "Node.js"; Command = "node"; Arguments = @("--version") },
  @{ Name = "pnpm"; Command = "pnpm"; Arguments = @("--version") },
  @{ Name = "Git"; Command = "git"; Arguments = @("--version") },
  @{ Name = "Docker"; Command = "docker"; Arguments = @("--version") }
)

$missing = @()
foreach ($check in $checks) {
  $tool = Get-Command $check.Command -ErrorAction SilentlyContinue
  if ($null -eq $tool) {
    Write-Output ("{0}: unavailable" -f $check.Name)
    if ($check.Name -ne "Docker") {
      $missing += $check.Name
    }
    continue
  }

  Write-Output ("{0}: {1}" -f $check.Name, (& $check.Command @($check.Arguments)))
}

if ($missing.Count -gt 0) {
  Write-Error ("Missing required tools: {0}" -f ($missing -join ", "))
  exit 1
}

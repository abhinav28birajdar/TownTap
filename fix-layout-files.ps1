# Fix all _layout.tsx files by removing deprecated headerBackTitleVisible property

$files = Get-ChildItem -Path "app" -Recurse -Filter "_layout.tsx"

foreach ($file in $files) {
    $content = Get-Content $file.FullName -Raw
    $modified = $false
    
    # Remove headerBackTitleVisible: false, (including newline)
    if ($content -match "headerBackTitleVisible:\s*false,?\s*\n") {
        $content = $content -replace "headerBackTitleVisible:\s*false,?\s*\n", ""
        $modified = $true
        Write-Host "  Removed headerBackTitleVisible from $($file.FullName)" -ForegroundColor Green
    }
    
    if ($modified) {
        Set-Content -Path $file.FullName -Value $content -NoNewline
    }
}

Write-Host "`nDone! Fixed all _layout files." -ForegroundColor Green

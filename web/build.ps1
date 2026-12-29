$ErrorActionPreference = 'Stop'
$utf8 = [System.Text.UTF8Encoding]::new($false, $true)
$output = Split-Path -Parent $PSScriptRoot
# Inline local resources so the standalone tools also work on file://.
foreach ($name in 'studio', 'compare', 'verify') {
    $template = [IO.File]::ReadAllText((Join-Path $PSScriptRoot "$name.html"), $utf8)
    $html = [regex]::Replace($template, '(?m)^/\* @include ([a-z]+[.](?:css|js)) \*/\r?\n', {
        param($match)
        $path = Join-Path $PSScriptRoot $match.Groups[1].Value
        [IO.File]::ReadAllText($path, $utf8)
    })
    if ($html.Contains('/* @include ')) { throw "Unresolved include in $name.html" }
    [IO.File]::WriteAllText((Join-Path $output "$name.html"), $html, $utf8)
}

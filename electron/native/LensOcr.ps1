$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$lensStream = $null
$lensBitmap = $null
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType=WindowsRuntime]
  $null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType=WindowsRuntime]
  $null = [Windows.Storage.Streams.DataWriter, Windows.Storage.Streams, ContentType=WindowsRuntime]
  $null = [Windows.Globalization.Language, Windows.Globalization, ContentType=WindowsRuntime]
  $lensAwaitMethod = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
  function Wait-LensOperation($operation, [Type]$resultType) {
    $task = $lensAwaitMethod.MakeGenericMethod($resultType).Invoke($null, @($operation))
    $task.GetAwaiter().GetResult()
  }
  $request = [Console]::In.ReadToEnd() | ConvertFrom-Json
  $languages = @([Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | ForEach-Object { @{tag=$_.LanguageTag; name=$_.DisplayName} })
  if ($request.action -eq 'languages') {
    @{ok=$true; languages=$languages; maxDimension=[Windows.Media.Ocr.OcrEngine]::MaxImageDimension} | ConvertTo-Json -Compress -Depth 4
    exit 0
  }
  if ($request.action -ne 'recognize' -or $request.image.Length -gt 24000000) { throw 'invalid-request' }
  $language = $languages | Where-Object { $_.tag -eq $request.language } | Select-Object -First 1
  if (!$language) { @{ok=$false; error='language-unavailable'} | ConvertTo-Json -Compress; exit 0 }
  $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new($language.tag))
  if (!$engine) { throw 'engine-unavailable' }
  $lensStream = [Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
  $writer = [Windows.Storage.Streams.DataWriter]::new($lensStream)
  try {
    $writer.WriteBytes([Convert]::FromBase64String($request.image))
    $null = Wait-LensOperation $writer.StoreAsync() ([uint32])
    $null = $writer.DetachStream()
  } finally { $writer.Dispose() }
  $lensStream.Seek(0)
  $decoder = Wait-LensOperation ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($lensStream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  if ($decoder.PixelWidth -gt [Windows.Media.Ocr.OcrEngine]::MaxImageDimension -or $decoder.PixelHeight -gt [Windows.Media.Ocr.OcrEngine]::MaxImageDimension) { throw 'image-too-large' }
  $lensBitmap = Wait-LensOperation ($decoder.GetSoftwareBitmapAsync([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8, [Windows.Graphics.Imaging.BitmapAlphaMode]::Premultiplied)) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $result = Wait-LensOperation ($engine.RecognizeAsync($lensBitmap)) ([Windows.Media.Ocr.OcrResult])
  @{ok=$true; language=$engine.RecognizerLanguage.LanguageTag; text=(@($result.Lines | ForEach-Object { $_.Text }) -join "`n")} | ConvertTo-Json -Compress -Depth 4
} catch {
  # Do not expose screenshots, text, filesystem paths or exception payloads in logs.
  @{ok=$false; error='ocr-unavailable'} | ConvertTo-Json -Compress
} finally {
  if ($lensBitmap) { $lensBitmap.Dispose() }
  if ($lensStream) { $lensStream.Dispose() }
}

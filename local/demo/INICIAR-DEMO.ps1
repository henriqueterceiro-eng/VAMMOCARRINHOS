param([switch]$ServerOnly,[int]$Port=8837)
$ErrorActionPreference='Stop'
$demoRoot=[IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$demoUrl="http://127.0.0.1:$Port/"
if(-not $ServerOnly){
  try { $test=Invoke-WebRequest -Uri ($demoUrl+'demo-info.json') -UseBasicParsing -TimeoutSec 2; $ready=($test.Content|ConvertFrom-Json).demo -eq $true } catch { $ready=$false }
  if(-not $ready){
    $arguments=@('-NoProfile','-ExecutionPolicy','Bypass','-File',('"'+$MyInvocation.MyCommand.Path+'"'),'-ServerOnly','-Port',$Port)
    Start-Process -FilePath powershell.exe -ArgumentList $arguments -WindowStyle Hidden
    for($attempt=0;$attempt -lt 30;$attempt++){
      Start-Sleep -Milliseconds 200
      try{$test=Invoke-WebRequest -Uri ($demoUrl+'demo-info.json') -UseBasicParsing -TimeoutSec 1;if(($test.Content|ConvertFrom-Json).demo -eq $true){$ready=$true;break}}catch{}
    }
  }
  if(-not $ready){throw 'Não foi possível abrir o servidor de demonstração. Confira se a porta 8837 está livre.'}
  Start-Process $demoUrl
  Write-Host ('Demonstração: '+$demoUrl)
  exit
}
$listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$Port)
$listener.Start(128)
$mime=@{'.html'='text/html; charset=utf-8';'.js'='application/javascript; charset=utf-8';'.css'='text/css; charset=utf-8';'.json'='application/json';'.webmanifest'='application/manifest+json';'.png'='image/png';'.svg'='image/svg+xml';'.woff2'='font/woff2';'.woff'='font/woff';'.ttf'='font/ttf';'.txt'='text/plain; charset=utf-8'}
$running=$true
try{
  while($running){
    $client=$listener.AcceptTcpClient();$client.ReceiveTimeout=3000;$client.SendTimeout=3000
    try{
      $stream=$client.GetStream();$reader=[IO.StreamReader]::new($stream,[Text.Encoding]::ASCII,$false,4096,$true)
      $line=$reader.ReadLine();if(-not $line){continue}
      do{$header=$reader.ReadLine()}while($header)
      $parts=$line.Split(' ');$verb=$parts[0];$urlPath=[Uri]::UnescapeDataString(($parts[1].Split('?')[0]))
      $status='200 OK';$type='text/plain; charset=utf-8'
      if($urlPath -eq '/__demo_stop'){$body=[Text.Encoding]::UTF8.GetBytes('Demonstração encerrada.');$running=$false}
      elseif($verb -notin @('GET','HEAD')){$status='405 Method Not Allowed';$body=[Text.Encoding]::UTF8.GetBytes('Somente arquivos locais.');}
      else{
        if($urlPath -eq '/'){$urlPath='/index.html'}
        $file=[IO.Path]::GetFullPath([IO.Path]::Combine($demoRoot,$urlPath.TrimStart('/').Replace('/',[IO.Path]::DirectorySeparatorChar)))
        if(-not $file.StartsWith($demoRoot+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($file)){$status='404 Not Found';$body=[Text.Encoding]::UTF8.GetBytes('Arquivo não encontrado.');}
        else{$body=[IO.File]::ReadAllBytes($file);$extension=[IO.Path]::GetExtension($file).ToLowerInvariant();if($mime.ContainsKey($extension)){$type=$mime[$extension]}else{$type='application/octet-stream'}}
      }
      $response="HTTP/1.1 $status`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store`r`nConnection: close`r`nX-Content-Type-Options: nosniff`r`n`r`n"
      $bytes=[Text.Encoding]::ASCII.GetBytes($response);$stream.Write($bytes,0,$bytes.Length);if($verb -ne 'HEAD'){$stream.Write($body,0,$body.Length)};$stream.Flush()
    }catch{}finally{$client.Close()}
  }
}finally{$listener.Stop()}

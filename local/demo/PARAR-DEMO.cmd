@echo off
powershell.exe -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:8837/__demo_stop' -TimeoutSec 3 | Out-Null } catch { }"

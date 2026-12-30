@echo off
cd /d "%~dp0"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /optimize /target:winexe /out:"Baby Bash.exe" /win32icon:launcher\icon.ico /r:System.Windows.Forms.dll /r:System.Drawing.dll launcher\BabyBash.cs
if errorlevel 1 (echo Build failed & exit /b 1)
echo Built "Baby Bash.exe"

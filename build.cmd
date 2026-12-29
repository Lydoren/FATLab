@echo off
setlocal
pushd "%~dp0" || exit /b 1
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "web\build.ps1"
if errorlevel 1 goto failed
if /i "%~1"=="--web" goto done
where cl.exe >nul 2>&1 && goto build
set "vswhere=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"
if not exist "%vswhere%" goto missing
for /f "usebackq tokens=*" %%i in (`"%vswhere%" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "vsdir=%%i"
if not defined vsdir goto missing
call "%vsdir%\VC\Auxiliary\Build\vcvars64.bat" >nul
if errorlevel 1 goto missing
:build
if not exist .build mkdir .build
cl /nologo /std:c++17 /EHsc /W4 /utf-8 /O2 /MT "src\main.cpp" /Fo:.build\main.obj /Fe:FileSystem.exe
if errorlevel 1 goto failed
cl /nologo /std:c++17 /EHsc /W4 /utf-8 /O2 /MT "src\studio.cpp" /Fo:.build\studio.obj /Fe:Studio.exe
if errorlevel 1 goto failed
:done
popd
exit /b 0
:failed
set "result=%errorlevel%"
popd
exit /b %result%
:missing
echo MSVC x64 not found. Install Visual Studio C++ Build Tools.
popd
exit /b 1

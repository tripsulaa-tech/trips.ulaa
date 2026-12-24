@echo off
setlocal
pushd "%~dp0"
if exist Ulaa.zip del /q Ulaa.zip

"%SystemRoot%\System32\tar.exe" -a -c -f Ulaa.zip ^
 --exclude=node_modules --exclude=dist --exclude=.git --exclude=.vercel ^
 --exclude=.wrangler --exclude=.temp --exclude=ulaa-storage-transfer ^
 --exclude=.env --exclude=.env.local --exclude=.env.production ^
 --exclude=.dev.vars* --exclude=*.pem --exclude=*.key --exclude=*.p12 ^
 --exclude=test.webp --exclude=package-lock.json --exclude=parisienneFont.ts ^
 --exclude=*.zip --exclude=*.dump --exclude=*.sql.gz --exclude=*.psd --exclude=PSD ^
 .

if errorlevel 1 (echo ZIP failed) else (for %%F in (Ulaa.zip) do echo Created Ulaa.zip - %%~zF bytes)
popd
pause

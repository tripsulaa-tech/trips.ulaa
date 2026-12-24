@echo off
setlocal
pushd "%~dp0"

set "ROOT="
for %%F in (package.json tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts vercel.json middleware.ts index.html admin.html justjini.html eslint.config.js knip.json .env.example ULAA_MIGRATION.md) do if exist "%%F" call set "ROOT=%%ROOT%% %%F"

echo.
echo Folder sizes, including images and videos:
for %%D in (src supabase cloudflare scripts docs public tests) do if exist "%%D\" call :size "%%D"

echo.
echo What does Claude need to see?
echo   1. Website pages, design, forms, games   - src
echo   2. Bookings, database, login, limits     - src, supabase
echo   3. Image upload or R2 worker             - src, cloudflare
echo   4. Not sure, or a full review            - all code folders
echo   5. I will type the folders or files
echo.
set "CHOICE=%~1"
if not defined CHOICE set /p "CHOICE=Enter 1-5: "

if "%CHOICE%"=="1" set "PICK=src" & goto make
if "%CHOICE%"=="2" set "PICK=src supabase" & goto make
if "%CHOICE%"=="3" set "PICK=src cloudflare" & goto make
if "%CHOICE%"=="4" set "PICK=src supabase cloudflare scripts docs tests" & goto make
if not "%CHOICE%"=="5" echo Please run again and enter 1 to 5. & goto end

echo.
echo Separate with spaces, for example: src\admin src\utils\captcha.ts supabase
set "PICK="
set /p "PICK=Include: "
if not defined PICK echo Nothing entered. & goto end

:make
set "LIST="
for %%I in (%PICK%) do if exist "%%I" (call set "LIST=%%LIST%% %%I") else echo Skipped, not found: %%I
if not defined LIST echo Nothing to zip. & goto end

if exist Ulaa.zip del /q Ulaa.zip
"%SystemRoot%\System32\tar.exe" -a -c -f Ulaa.zip ^
 --exclude=node_modules --exclude=dist --exclude=.git --exclude=.vercel ^
 --exclude=.wrangler --exclude=.temp ^
 --exclude=.env --exclude=.env.local --exclude=.env.development --exclude=.env.production ^
 --exclude=.dev.vars* --exclude=*.pem --exclude=*.key --exclude=*.p12 ^
 --exclude=*.zip --exclude=*.dump --exclude=*.sql.gz ^
 --exclude=*.jpg --exclude=*.jpeg --exclude=*.png --exclude=*.webp --exclude=*.gif ^
 --exclude=*.avif --exclude=*.mp4 --exclude=*.mov --exclude=*.psd ^
 --exclude=package-lock.json --exclude=parisienneFont.ts ^
 %ROOT% %LIST%

if errorlevel 1 echo ZIP failed. & goto end
echo.
for %%F in (Ulaa.zip) do echo Created %%~fF - %%~zF bytes
echo Included:%LIST% and the main config files.

:end
popd
pause
exit /b

:size
set /a BYTES=0
for /r "%~1" %%F in (*) do set /a BYTES+=%%~zF
set /a KB=BYTES/1024
echo   %~1 - %KB% KB
exit /b

@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   Chef Pop - Build and Push to GitHub
echo ============================================

echo [1/4] Running production build check...
call npm.cmd run build
if errorlevel 1 (
  echo [ERROR] Build failed. Push aborted.
  pause
  exit /b 1
)

echo.
echo [2/4] Staging files...
git add -A
git status -s

git diff --cached --quiet
if %errorlevel%==0 (
  echo No new changes to commit. Syncing and pushing...
  goto :do_push
)

set "COMMIT_MSG=%*"
if "%COMMIT_MSG%"=="" set /p "COMMIT_MSG=Commit message (Enter for default): "
if "%COMMIT_MSG%"=="" set "COMMIT_MSG=Update Chef Pop"

echo.
echo [3/4] Committing: "%COMMIT_MSG%"
git commit -m "%COMMIT_MSG%"
if errorlevel 1 (
  echo [ERROR] git commit failed. Check git user.name and user.email.
  pause
  exit /b 1
)

:do_push
echo.
echo [4/4] Syncing with origin/main and pushing...
git fetch origin main >nul 2>&1
if not errorlevel 1 (
  git merge origin/main --allow-unrelated-histories --no-edit
  if errorlevel 1 (
    echo [ERROR] Merge conflict detected. Please resolve and retry.
    pause
    exit /b 1
  )
)

git push -u origin main
if errorlevel 1 (
  echo [ERROR] git push failed. Check GitHub login or permissions.
  pause
  exit /b 1
)

echo.
echo ============================================
echo   Push complete! Deploying to GitHub Pages...
echo   URL: https://gcolombo25-jrp.github.io/chef-pop/
echo ============================================
pause
endlocal

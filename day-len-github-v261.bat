@echo off
REM ============================================================
REM Day Vong 56 buoc 0 (HUD chan doan xoay khung nhin) len GitHub
REM (nhanh main) - OpenLab 3D, phien ban 2.6.1
REM Cach dung: giai nen file zip thay doi v261 vao thu muc goc
REM cua repo openlab-3d tren may Windows, dat file .bat nay o
REM goc repo roi nhan dup. No se tu commit + push len main,
REM Vercel tu cap nhat tu GitHub.
REM Chu y: KHONG day 3 thu cam (runbook 0.4):
REM   openlab3d-scorm-2.5.0.zip, WF0708_NEW_BLOCK.ts.txt,
REM   public/hand-tracking/
REM ============================================================
chcp 65001 >nul
cd /d "%~dp0"

echo === 0. Kiem tra git ===
git --version >nul 2>&1
if errorlevel 1 (
  echo MAY NAY CHUA CAI GIT. Cai git truoc: https://git-scm.com/download/win
  echo Cai xong mo lai cua so cmd moi roi chay lai file nay.
  pause
  exit /b 1
)

echo === 1. Kiem tra repo ===
git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
  echo KHONG PHAI repo git. Dat file .bat nay vao thu muc goc cua repo openlab-3d roi chay lai.
  pause
  exit /b 1
)
for /f %%b in ('git rev-parse --abbrev-ref HEAD') do set BRANCH=%%b
echo Nhanh hien tai: %BRANCH%
if not "%BRANCH%"=="main" (
  echo Dung lai: ban dang o nhanh %BRANCH%, khong phai main.
  pause
  exit /b 1
)

echo === 2. Dong bo voi remote ===
git fetch origin
if errorlevel 1 (
  echo Fetch loi (mang hoac chua dang nhap GitHub). Xem thong bao tren.
  pause
  exit /b 1
)
git status -sb | findstr /C:"behind" >nul
if not errorlevel 1 (
  echo Main local dang sau remote. Chay "git pull" truoc roi chay lai file nay.
  pause
  exit /b 1
)
echo Cac commit chua day (neu co):
git log origin/main..HEAD --oneline

echo === 3. Chan file cam day (runbook 0.4) ===
findstr /C:"openlab3d-scorm-2.5.0.zip" .gitignore >nul 2>&1 || echo openlab3d-scorm-2.5.0.zip>>.gitignore
findstr /C:"WF0708_NEW_BLOCK.ts.txt" .gitignore >nul 2>&1 || echo WF0708_NEW_BLOCK.ts.txt>>.gitignore
findstr /C:"public/hand-tracking/" .gitignore >nul 2>&1 || echo public/hand-tracking/>>.gitignore
git add -A
git reset -q -- openlab3d-scorm-2.5.0.zip WF0708_NEW_BLOCK.ts.txt public/hand-tracking/ 2>nul

echo === 4. File se commit ===
git status --short
git diff --cached --name-only | findstr /C:"openlab3d-scorm-2.5.0.zip" /C:"WF0708_NEW_BLOCK.ts.txt" /C:"public/hand-tracking/" >nul
if not errorlevel 1 (
  echo PHAT HIEN file cam day trong danh sach commit. Dung lai, kiem tra lai.
  pause
  exit /b 1
)
git diff --cached --quiet
if not errorlevel 1 (
  echo Khong co thay doi nao de commit.
  pause
  exit /b 0
)

echo === 5. Commit + push len main ===
git commit -m "Vong 56 buoc 0 (v2.6.1): HUD chan doan xoay khung nhin 2 tay"
if errorlevel 1 (
  echo Commit loi. Xem thong bao tren.
  pause
  exit /b 1
)
git push origin main
if errorlevel 1 (
  echo Push loi. Neu bao loi dang nhap/quyen: mo GitHub Desktop hoac chay "git push" tay 1 lan de dang nhap, roi chay lai file nay.
  pause
  exit /b 1
)

echo.
echo XONG. Da day len GitHub (main). Vercel se tu cap nhat.
pause

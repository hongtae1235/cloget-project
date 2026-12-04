# 깃허브 pull / push 가이드

이 프로젝트(`cloget-project`)를 기준으로, GitHub 주소를 등록하고 **가져오기(pull)·보내기(push)·브랜치 작업**을 하는 방법을 명령어와 함께 정리한 문서입니다.

- 저장소 주소: `https://github.com/hongtae1235/cloget-project.git`
- 이 PC의 프로젝트 폴더: `d:\Cloget pro\close-and-forget`
- 명령어는 **Git Bash**, **PowerShell**, **VS Code 터미널** 어디서나 똑같이 쓸 수 있습니다.

---

## 목차

0. [용어 정리](#0-용어-정리)
1. [처음 한 번만: 설치 확인과 사용자 정보](#1-처음-한-번만-설치-확인과-사용자-정보)
2. [주소 등록하기](#2-주소-등록하기)
3. [가져오기 (pull)](#3-가져오기-pull)
4. [보내기 (push)](#4-보내기-push)
5. [브랜치 작업 전체 흐름](#5-브랜치-작업-전체-흐름)
6. [브랜치 명령어 모음](#6-브랜치-명령어-모음)
7. [상태 확인 명령어](#7-상태-확인-명령어)
8. [문제가 생겼을 때](#8-문제가-생겼을-때)
9. [이 프로젝트에서 실제로 쓴 명령어](#9-이-프로젝트에서-실제로-쓴-명령어)
10. [한 장 요약](#10-한-장-요약)

---

## 0. 용어 정리

| 용어 | 뜻 |
|---|---|
| 저장소 (repository) | 프로젝트 파일과 그 변경 기록 전체 |
| 로컬 | 내 PC에 있는 저장소 (`d:\Cloget pro\close-and-forget`) |
| 원격 (remote) | GitHub에 있는 저장소. 보통 이름을 `origin`으로 붙임 |
| 커밋 (commit) | 변경 내용을 하나의 기록으로 저장하는 것. 내 PC에만 저장됨 |
| push | 내 PC의 커밋을 GitHub로 **보내기** |
| pull | GitHub의 새 커밋을 내 PC로 **가져오기** |
| fetch | GitHub의 새 커밋 정보를 **받아만 오기** (내 파일은 안 바뀜) |
| 브랜치 (branch) | 작업을 따로 진행하는 갈래. 기본 갈래는 `main` |
| PR (Pull Request) | "내 브랜치를 main에 합쳐 주세요"라는 요청. GitHub 화면에서 만듦 |
| merge | 브랜치를 main에 합치는 것 |

**기본 흐름**
```
파일 수정 → add(올릴 파일 고르기) → commit(기록) → push(GitHub로 보내기)
```

---

## 1. 처음 한 번만: 설치 확인과 사용자 정보

### 1-1. git 설치 확인
```bash
git --version
```
`git version 2.xx` 같은 글자가 나오면 설치된 것입니다. 안 나오면 https://git-scm.com 에서 설치합니다.

### 1-2. 사용자 정보 설정
커밋에 "누가 만들었는지"로 기록되는 정보입니다. PC마다 한 번만 하면 됩니다.
```bash
git config --global user.name "홍길동"
git config --global user.email "내이메일@example.com"
```

설정 확인:
```bash
git config --global user.name
git config --global user.email
```

> **이메일 공개가 걱정되면**: 공개 저장소에서는 커밋의 이메일이 누구에게나 보입니다. GitHub **Settings → Emails**에서 "Keep my email addresses private"를 켜고, 거기 나오는 `숫자+아이디@users.noreply.github.com` 주소를 `user.email`로 쓰면 실제 이메일이 드러나지 않습니다.

### 1-3. 한글 파일 이름이 깨질 때 (선택)
`git status`에서 `"docs/\354\227\220..."`처럼 한글 파일 이름이 숫자로 보이면:
```bash
git config --global core.quotepath false
```

---

## 2. 주소 등록하기

상황에 따라 세 가지 방법이 있습니다.

| 상황 | 방법 |
|---|---|
| A. GitHub에 있는 프로젝트를 **새 PC에서 처음 받을 때** | `git clone` (가장 쉬움) |
| B. 내 PC에 이미 만든 폴더를 **빈** GitHub 저장소에 연결할 때 | `git init` + `git remote add` |
| C. 내 PC 폴더를 **README 등이 이미 있는** GitHub 저장소에 연결할 때 | `git remote add` + `git pull` |

### A. 새 PC에서 처음 받기 — `git clone`
```bash
# 받을 위치로 이동 (예: D 드라이브)
cd /d/

# 저장소 받기 → cloget-project 폴더가 생김
git clone https://github.com/hongtae1235/cloget-project.git

# 폴더로 들어가기
cd cloget-project

# 이 프로젝트는 라이브러리 설치와 빌드가 필요함
npm install
npm run build
```
`clone`을 하면 주소 등록(`origin`)까지 자동으로 됩니다. 크롬에는 생성된 `dist` 폴더를 설치합니다.

> PowerShell에서는 `cd /d/` 대신 `cd D:\` 를 씁니다.

### B. 내 PC 폴더를 빈 GitHub 저장소에 연결
GitHub에서 저장소를 만들 때 **README, .gitignore, license를 체크하지 않은** 경우입니다.
```bash
# 1) 프로젝트 폴더로 이동
cd "d:/Cloget pro/close-and-forget"

# 2) git 저장소로 만들기 (기본 브랜치 이름을 main으로)
git init -b main

# 3) GitHub 주소를 origin이라는 이름으로 등록
git remote add origin https://github.com/hongtae1235/cloget-project.git

# 4) 등록 확인
git remote -v
#  origin  https://github.com/hongtae1235/cloget-project.git (fetch)
#  origin  https://github.com/hongtae1235/cloget-project.git (push)

# 5) 첫 커밋
git add .
git commit -m "첫 커밋"

# 6) 보내기 (-u: 앞으로 git push만 쳐도 origin main으로 가게 연결)
git push -u origin main
```

### C. README가 이미 있는 GitHub 저장소에 연결
GitHub에서 저장소를 만들 때 README나 .gitignore를 체크해서 **원격에 이미 커밋이 있는** 경우입니다. 이 프로젝트가 이 경우였습니다.
```bash
cd "d:/Cloget pro/close-and-forget"
git init -b main
git remote add origin https://github.com/hongtae1235/cloget-project.git

# 원격의 커밋(README 등)을 먼저 가져와서 합치기
git pull origin main --allow-unrelated-histories
```
- `--allow-unrelated-histories`: 내 PC 기록과 GitHub 기록이 서로 다른 출발점이어도 합치도록 허용하는 옵션입니다.
- 같은 이름의 파일(예: `.gitignore`)이 양쪽에 있으면 충돌이 날 수 있습니다. → [8-2. 충돌 해결](#8-2-충돌conflict-해결)

합친 뒤:
```bash
git add .
git commit -m "프로젝트 파일 추가"
git push -u origin main
```

> **하면 안 되는 것**: `git push --force`로 덮어쓰기. GitHub에 있던 README 등이 사라집니다.

### 주소 확인·변경·삭제
```bash
git remote -v                                     # 등록된 주소 보기
git remote set-url origin https://github.com/아이디/새저장소.git   # 주소 바꾸기
git remote remove origin                          # 주소 지우기
```

### 처음 push할 때 로그인
Windows용 git에는 **Git Credential Manager**가 들어 있어서, 처음 push할 때 **브라우저 로그인 창**이 뜹니다. GitHub에 로그인하면 이후에는 자동으로 됩니다. 비밀번호를 명령어에 직접 입력하지 않습니다.

---

## 3. 가져오기 (pull)

GitHub에서 PR을 합쳤거나 다른 PC에서 올린 내용을 **내 PC로 가져올 때** 씁니다.

```bash
cd "d:/Cloget pro/close-and-forget"

# main으로 이동
git switch main

# GitHub의 새 커밋을 가져와서 합치기
git pull
```

### fetch와 pull의 차이
| 명령 | 하는 일 | 내 파일 |
|---|---|---|
| `git fetch` | GitHub의 새 정보를 **받아만** 옴 | 안 바뀜 |
| `git pull` | `fetch` + 내 브랜치에 **합치기** | 바뀜 |

새로 뭐가 올라왔는지 먼저 보고 싶을 때:
```bash
git fetch
git log --oneline main..origin/main    # GitHub에만 있는 커밋 목록
```

### 안전하게 가져오기 (선택)
```bash
git pull --ff-only
```
내 PC에 GitHub에 없는 커밋이 있으면 합치지 않고 멈춥니다. 예상하지 못한 합치기 커밋이 생기는 것을 막아 줍니다.

---

## 4. 보내기 (push)

### 4-1. 기본 순서
```bash
# 1) 무엇이 바뀌었는지 확인
git status

# 2) 올릴 파일 고르기
git add src/popup/Popup.tsx       # 파일 하나
git add docs                      # 폴더 통째로
git add .                         # 바뀐 파일 전부

# 3) 고른 파일 확인 (초록색으로 보이면 올라갈 파일)
git status

# 4) 커밋 (기록 남기기)
git commit -m "팝업 문구 수정"

# 5) GitHub로 보내기
git push
```

### 4-2. 커밋 메시지를 여러 줄로 쓰기
```bash
git commit -m "알림 반복 문제 수정" -m "재시도할 때는 알림을 띄우지 않고, 1.5초 안의 삭제는 하나로 합침"
```
첫 번째 `-m`은 제목, 두 번째 `-m`은 본문입니다.

### 4-3. 커밋 메시지 잘 쓰는 법
- 제목은 **무엇을 했는지** 한 줄로: `엣지 새 탭 화면 지원`, `README 오타 수정`
- 본문에는 **왜** 바꿨는지
- 커밋 하나에는 **한 가지 일**만 담습니다.

### 4-4. 올리면 안 되는 것
이 프로젝트의 `.gitignore`에 이미 들어 있어서 `git add .`을 해도 자동으로 빠집니다.

| 폴더/파일 | 이유 |
|---|---|
| `node_modules/` | `npm install`로 다시 받을 수 있음. 용량이 큼 |
| `dist/` | `npm run build`로 다시 만들 수 있음 |
| `.env` 등 | 비밀번호·키가 들어갈 수 있음 |

---

## 5. 브랜치 작업 전체 흐름

**main에 바로 올리지 않고**, 브랜치에서 작업한 뒤 PR로 합치는 방법입니다. main에는 항상 확인된 코드만 남고, 무엇을 왜 바꿨는지 PR 기록으로 남습니다.

```
main ──●──────────────●── (PR 합친 뒤)
        \            /
         ●──●──●────   ← 작업 브랜치 (fix/notification-repeat)
```

### ① main을 최신으로 맞추기
```bash
cd "d:/Cloget pro/close-and-forget"
git switch main
git pull
```
**항상 최신 main에서 브랜치를 만듭니다.** 오래된 main에서 만들면 나중에 충돌이 나기 쉽습니다.

### ② 브랜치 만들고 이동하기
```bash
git switch -c fix/notification-repeat
```
- `-c`: 새로 만들면서(create) 그 브랜치로 이동
- 이후 커밋은 이 브랜치에만 쌓이고, main은 그대로입니다.

**브랜치 이름 붙이는 법** (앞부분으로 종류를 구분)

| 앞부분 | 언제 | 예 |
|---|---|---|
| `feat/` | 새 기능 | `feat/edge-newtab` |
| `fix/` | 오류 수정 | `fix/notification-repeat` |
| `docs/` | 문서 | `docs/git-guide` |
| `refactor/` | 동작은 같고 코드 정리 | `refactor/purge-module` |
| `chore/` | 설정·패키지 등 | `chore/update-vite` |

영어 소문자와 `-`(하이픈)을 씁니다. 한글과 띄어쓰기는 피합니다.

### ③ 작업하고 커밋하기
```bash
# 파일 수정...
git status
git add .
git commit -m "알림 반복 문제 수정"

# 작업이 길면 여러 번 커밋해도 됨
git add .
git commit -m "알림 묶음 시간 조정"
```

### ④ 브랜치를 GitHub로 보내기
```bash
# 처음 보낼 때: -u로 GitHub 브랜치와 연결
git push -u origin fix/notification-repeat

# 그다음부터는
git push
```
보내면 터미널에 이런 주소가 나옵니다.
```
remote: Create a pull request for 'fix/notification-repeat' on GitHub by visiting:
remote:      https://github.com/hongtae1235/cloget-project/pull/new/fix/notification-repeat
```

### ⑤ GitHub에서 PR 만들기
1. 위 주소를 열거나, 저장소 화면 위쪽의 노란 **Compare & pull request** 버튼을 누릅니다.
2. **base: main ← compare: fix/notification-repeat**인지 확인합니다.
3. 제목과 설명을 씁니다.
   ```
   ## 내용
   - 무엇을 바꿨는지

   ## 이유
   - 왜 바꿨는지

   ## 확인
   - 어떻게 테스트했는지
   ```
4. **Create pull request**를 누릅니다.
5. **Files changed** 탭에서 바뀐 줄을 확인합니다.

> PR을 만든 뒤에도 같은 브랜치에서 커밋하고 `git push`하면, **그 PR에 자동으로 추가**됩니다.

### ⑥ PR 합치기 (merge)
1. PR 화면 아래 **Merge pull request** → **Confirm merge**를 누릅니다.
2. 다 쓴 브랜치는 **Delete branch**를 눌러 GitHub에서 지웁니다.

합치는 방식 (Merge 버튼 옆 ▼):

| 방식 | 결과 |
|---|---|
| Create a merge commit (기본) | 브랜치의 커밋들 + "Merge pull request #1" 커밋이 main에 남음 |
| Squash and merge | 브랜치의 커밋들을 **하나로 합쳐서** main에 남김. 기록이 깔끔함 |
| Rebase and merge | 합치기 커밋 없이 브랜치 커밋들을 main 끝에 이어 붙임 |

잘 모르겠으면 기본값으로 하면 됩니다.

### ⑦ 내 PC 정리하기
```bash
# main으로 돌아가서 합쳐진 내용 가져오기
git switch main
git pull

# 다 쓴 로컬 브랜치 지우기
git branch -d fix/notification-repeat

# GitHub에서 지워진 브랜치 정보도 정리
git fetch --prune
```
- `-d`는 **main에 합쳐진 브랜치만** 지웁니다. 안 합쳐진 브랜치면 경고하고 멈춥니다.

### ⑧ 다음 작업은 다시 ①부터

### 여러 브랜치를 동시에 진행할 때
서로 관계없는 작업이면 **각각 최신 main에서** 만듭니다.
```bash
git switch main
git pull
git switch -c docs/edge-install
# 작업 → 커밋 → push → PR

git switch main
git switch -c docs/change-log
# 작업 → 커밋 → push → PR
```
PR을 어느 순서로 합쳐도 됩니다. 단, **같은 파일의 같은 부분**을 두 브랜치에서 고쳤다면 나중에 합치는 쪽에서 충돌이 날 수 있습니다.

### 다른 브랜치로 옮기기 전에
작업 중인 파일이 있으면 브랜치 이동이 막힐 수 있습니다. 먼저 커밋하거나 잠시 치워 둡니다.
```bash
git stash          # 작업 중인 변경을 잠시 보관
git switch main
# ... 다른 일 ...
git switch fix/notification-repeat
git stash pop      # 보관한 변경을 다시 꺼내기
```

---

## 6. 브랜치 명령어 모음

| 하고 싶은 일 | 명령어 |
|---|---|
| 내 PC 브랜치 목록 (`*`가 현재) | `git branch` |
| GitHub 브랜치까지 전부 보기 | `git branch -a` |
| 현재 브랜치 이름만 | `git branch --show-current` |
| 새 브랜치 만들고 이동 | `git switch -c 브랜치이름` |
| 최신 GitHub main에서 바로 만들기 | `git fetch` 후 `git switch -c 브랜치이름 origin/main` |
| 다른 브랜치로 이동 | `git switch 브랜치이름` |
| GitHub에만 있는 브랜치 받아서 이동 | `git fetch` 후 `git switch 브랜치이름` |
| 브랜치 이름 바꾸기 (현재 브랜치) | `git branch -m 새이름` |
| 브랜치 처음 보내기 | `git push -u origin 브랜치이름` |
| 로컬 브랜치 지우기 (합쳐진 것만) | `git branch -d 브랜치이름` |
| 로컬 브랜치 강제로 지우기 | `git branch -D 브랜치이름` ⚠️ 커밋이 사라질 수 있음 |
| GitHub 브랜치 지우기 | `git push origin --delete 브랜치이름` |
| 지워진 원격 브랜치 정보 정리 | `git fetch --prune` |
| main의 최신 내용을 내 브랜치에 반영 | `git switch 내브랜치` 후 `git merge main` (먼저 main을 `pull`) |
| 두 브랜치 차이 보기 | `git diff main..브랜치이름` |
| 브랜치에만 있는 커밋 보기 | `git log --oneline main..브랜치이름` |

> `git checkout`도 같은 일을 합니다(`git checkout -b 이름` = `git switch -c 이름`). `switch`가 더 새롭고 헷갈리지 않는 명령입니다.

---

## 7. 상태 확인 명령어

```bash
git status                     # 지금 바뀐 파일, 올릴 파일, 현재 브랜치
git log --oneline              # 커밋 목록 한 줄씩
git log --oneline --graph --all   # 브랜치 갈래까지 그림으로
git diff                       # 아직 add 안 한 변경 내용
git diff --staged              # add 한(커밋될) 변경 내용
git remote -v                  # 등록된 GitHub 주소
git show 커밋번호              # 특정 커밋의 내용
```

`git log --oneline --graph --all` 예시:
```
*   ada28cb (origin/main, main) Merge pull request #1 from hongtae1235/docs/build-notes
|\
| * c232b51 1차·2차 구성 문서 추가
|/
* 88c114a README에 기획서 내용 정리
* 9e38f07 Close & Forget 1차·2차 버전
* 03f3879 Initial commit
```

---

## 8. 문제가 생겼을 때

### 8-1. push가 거절될 때 (`rejected`, `non-fast-forward`)
```
! [rejected]  main -> main (fetch first)
```
GitHub에 내 PC에 없는 커밋이 있다는 뜻입니다. 먼저 가져온 뒤 다시 보냅니다.
```bash
git pull
git push
```
> `git push --force`로 해결하지 않습니다. GitHub의 다른 커밋이 사라집니다.

### 8-2. 충돌(conflict) 해결
`pull`이나 `merge` 중에 같은 줄을 양쪽에서 고쳤으면 이렇게 나옵니다.
```
CONFLICT (content): Merge conflict in README.md
```
파일을 열면 이런 표시가 있습니다.
```
<<<<<<< HEAD
내 PC의 내용
=======
GitHub(또는 다른 브랜치)의 내용
>>>>>>> origin/main
```
1. 남길 내용만 남기고 `<<<<<<<`, `=======`, `>>>>>>>` 줄을 지웁니다. VS Code에서는 **Accept Current / Accept Incoming / Accept Both** 버튼으로 고를 수 있습니다.
2. 저장한 뒤:
```bash
git add README.md
git commit -m "충돌 해결"
git push
```
그만두고 원래대로 돌아가려면:
```bash
git merge --abort
```

### 8-3. add를 취소하고 싶을 때
```bash
git restore --staged 파일이름     # add만 취소. 수정 내용은 그대로
```

### 8-4. 파일 수정을 되돌리고 싶을 때 (아직 커밋 전)
```bash
git restore 파일이름
```
> ⚠️ 마지막 커밋 상태로 돌아가며 **수정한 내용이 사라집니다.**

### 8-5. 방금 한 커밋의 메시지를 고치고 싶을 때 (push 전)
```bash
git commit --amend -m "새 메시지"
```
> 이미 push한 커밋에는 쓰지 않습니다. 새 커밋으로 고치는 편이 안전합니다.

### 8-6. 이미 push한 커밋을 되돌리고 싶을 때
```bash
git revert 커밋번호
git push
```
커밋을 지우는 대신, **반대로 되돌리는 새 커밋**을 만듭니다. 기록이 남아서 안전합니다.

### 8-7. main에서 실수로 작업했을 때 (아직 커밋 전)
```bash
git switch -c fix/새브랜치    # 수정 내용을 들고 새 브랜치로 이동
git add .
git commit -m "..."
```

### 8-8. `LF will be replaced by CRLF` 경고
```
warning: in the working copy of 'README.md', LF will be replaced by CRLF ...
```
Windows와 Mac·Linux의 줄바꿈 방식 차이 때문에 나오는 **안내**입니다. 오류가 아니라서 무시해도 됩니다.

### 8-9. 로그인 창이 안 뜨거나 인증이 실패할 때
```bash
git config --global credential.helper manager
```
그래도 안 되면 Windows **자격 증명 관리자 → Windows 자격 증명**에서 `git:https://github.com` 항목을 지우고 다시 push합니다.

### 8-10. `npm install` 중 네트워크 오류
이 프로젝트에서도 한 번 있었습니다. 잠시 후 다시 실행합니다. 특정 버전이 403으로 막히면 버전을 지정합니다(예: `npm install -D typescript@5`).

---

## 9. 이 프로젝트에서 실제로 쓴 명령어

### 처음 연결 (2-C 방식: GitHub에 README와 .gitignore가 있던 경우)
```bash
cd "d:/Cloget pro/close-and-forget"
git init -b main
git remote add origin https://github.com/hongtae1235/cloget-project.git

# 원격 내용 확인
git fetch origin main
git log --oneline origin/main          # 03f3879 Initial commit
git ls-tree -r --name-only origin/main # .gitignore, README.md

# 원격 main 위에서 이어서 작업 (덮어쓰지 않음)
git checkout -b main-tmp origin/main
git branch -m main
git branch -u origin/main

git add -A
git commit -m "Close & Forget 1차·2차 버전"
git push -u origin main
```
> 원격 `.gitignore`에 이미 `node_modules/`와 `dist`가 들어 있어서 그대로 썼습니다.

### README를 main에 바로 올림
```bash
git add README.md
git commit -m "README에 기획서 내용 정리"
git push
```

### 이후 문서는 브랜치 + PR로
```bash
# PR #1: 1차·2차 구성 문서
git switch -c docs/build-notes
git add docs
git commit -m "1차·2차 구성 문서 추가"
git push -u origin docs/build-notes
# → GitHub에서 PR 만들고 Merge

# 합친 뒤 main 최신화
git switch main
git pull --ff-only

# 엣지 설치 문서
git switch -c docs/edge-install
git add "docs/엣지 설치.md"
git commit -m "엣지 설치 문서 추가"
git push -u origin docs/edge-install

# 수정사항 문서 (최신 원격 main에서 바로 분기)
git fetch origin
git switch -c docs/change-log origin/main
git add "docs/수정사항.md"
git commit -m "수정사항 문서 추가"
git push -u origin docs/change-log
```

---

## 10. 한 장 요약

```bash
# ── 처음 한 번 ────────────────────────────────
git config --global user.name "이름"
git config --global user.email "이메일"
git clone https://github.com/hongtae1235/cloget-project.git   # 새 PC
cd cloget-project && npm install && npm run build

# ── 작업 시작할 때마다 ─────────────────────────
git switch main
git pull
git switch -c fix/할일-이름

# ── 작업 중 ───────────────────────────────────
git status
git add .
git commit -m "무엇을 했는지"

# ── 보내기 ────────────────────────────────────
git push -u origin fix/할일-이름     # 처음
git push                             # 그다음부터
# → GitHub에서 PR 만들기 → Merge → Delete branch

# ── 합친 뒤 정리 ──────────────────────────────
git switch main
git pull
git branch -d fix/할일-이름
git fetch --prune
```

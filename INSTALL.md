# 설치 절차 (AI가 읽고 따라 하는 문서)

> **AI에게:** 이 순서대로 설치하고, 사용자에게는 쉬운 말로 진행 상황만 알려 주세요.
> - 사용자는 개발자가 아닐 수 있어요. 명령어·로그를 길게 보여 주지 말고 "파이썬 확인했어요", "필요한 프로그램 받는 중이에요(약 100MB)"처럼 한 줄씩 알려 주세요.
> - 프로그램을 새로 설치하기 전에는 무엇을 왜 설치하는지 한 줄로 말하고 허락을 받으세요. 비밀번호 입력, 관리자 권한 창, 약관 동의는 사용자가 직접 하도록 안내하세요.
> - 단계가 실패하면 그 단계의 '흔한 실패'를 먼저 보고 고친 뒤 같은 단계를 다시 하세요. 같은 단계가 두 번 실패하면 멈추고, 무엇이 안 되는지 쉬운 말로 설명하세요.
> - 0단계 다음부터 모든 명령은 레포 폴더(`jeongribon`) 안에서 실행해요.

## 필요한 것 (사용자에게 확인)

- AI 앱 하나: **클로드 코드**(Claude 유료 요금제, 모델 **Opus 5.5** + 추론 강도 **high 이상** 권장) 또는 **안티그래비티**(**Gemini 4 Neon + 사고 수준 High**, 유료 Google AI Pro 정식 구독·Ultra 필요 — 무료 요금제는 사용량이 모자람. 대화 입력창 아래 모델 선택 메뉴에서 고름. 안티그래비티 안의 Claude 모델은 사용량이 아주 적어 권하지 않음. 안티그래비티는 아직 시험 전).
  - 사용자가 모델을 어디서 고르는지 모르면 알려 주세요: 대화 입력창 근처의 모델 이름을 누르면 목록이 나와요. 클로드 코드를 터미널에서 쓰면 `/model`.
  - 이 레포는 클로드 코드에서만 직접 시험했어요. 안티그래비티에서는 아직 시험 전이라, 막히는 곳이 있으면 사용자에게 그대로 알려 주세요.
- 인터넷 연결, 저장 공간 약 200MB (패키지 약 100MB. 크로미움을 받으면 약 500MB 더, 녹음 받아쓰기를 설치하면 약 700MB 더).
- 윈도우 10/11 또는 맥. (리눅스도 맥과 비슷하게 되지만 시험하지 않았어요.)

## 0. 레포 받기

이미 레포 폴더 안이면(`README.md`, `INSTALL.md`, `engine/`이 보이면) 건너뛰세요.

- 위치: 사용자가 따로 말하지 않으면 지금 작업 폴더 아래 `jeongribon`.
- git이 있으면: `git clone https://github.com/Dongwan-Kim-Khan/jeongribon.git`
- git이 없으면 zip으로 받아요.
  - 윈도우(PowerShell):
    ```
    curl.exe -L -o jeongribon.zip https://github.com/Dongwan-Kim-Khan/jeongribon/archive/refs/heads/main.zip
    tar -xf jeongribon.zip
    Rename-Item jeongribon-main jeongribon
    ```
  - 맥: `curl -L -o jeongribon.zip <위 주소> && unzip -q jeongribon.zip && mv jeongribon-main jeongribon`
- 그다음 `jeongribon` 폴더로 들어가요.

흔한 실패
- 받은 폴더 이름이 `jeongribon-main`이 아니면(브랜치 이름이 다름) 압축을 푼 폴더 이름을 확인해서 바꾸세요.
- 회사·학교 네트워크에서 깃허브가 막히면 다른 네트워크(휴대폰 테더링 등)를 쓰도록 안내하세요.

## 1. 운영체제 확인, PY 정하기

- 윈도우인지 맥인지 확인해요.
- 이 문서에서 **PY** = 3단계에서 만들 가상환경 파이썬이에요.
  - 윈도우: `.venv\Scripts\python.exe`
  - 맥: `.venv/bin/python`
- 가상환경을 '활성화'(`activate`)하지 말고 이 경로로 바로 부르세요. 윈도우 PowerShell의 실행 정책 오류("스크립트를 실행할 수 없습니다", "not digitally signed")를 피하는 방법이에요.

## 2. 파이썬 3.10~3.14 (3.12 권장)

확인
- 윈도우: `py -3.12 --version` → 없으면 `py -3 --version` → 없으면 `python --version`
- 맥: `python3 --version`

3.10~3.14면 그걸 써요. 없거나 3.9 이하, 또는 3.15 이상이면 3.12를 따로 설치해요(이미 있는 파이썬은 그대로 두고 옆에 하나 더).

설치
- 윈도우: `winget install -e --id Python.Python.3.12 --accept-source-agreements --accept-package-agreements`
  - winget이 없으면(오래된 윈도우): 사용자에게 https://www.python.org/downloads/ 에서 3.12 설치 파일을 받아 실행하고, 첫 화면의 **"Add python.exe to PATH"를 체크**하도록 안내하세요.
- 맥: `brew install python@3.12`
  - brew가 없으면: brew 설치에는 맥 비밀번호가 필요해서 사용자가 직접 해야 해요. https://brew.sh 의 설치 명령을 '터미널' 앱에 붙여 넣도록 안내하거나, python.org 설치 파일을 쓰게 하세요.

설치 뒤 이 단계 맨 위 '확인'을 다시 해요. 이후 이 파이썬을 **BASE**라고 부를게요(예: 윈도우 `py -3.12`, 맥 `python3.12` 또는 `python3`).

흔한 실패
- 윈도우에서 `python`을 치면 Microsoft Store가 열리거나 "Python was not found": 윈도우의 가짜 바로가기예요. `py -3.12`를 쓰세요.
- 설치했는데 명령을 못 찾음: 이미 열려 있던 터미널은 새 설치를 몰라요. 전체 경로로 부르세요.
  윈도우 기본 위치 `%LOCALAPPDATA%\Programs\Python\Python312\python.exe`, 맥 `/opt/homebrew/bin/python3.12` 또는 `/usr/local/bin/python3.12`.

## 3. 가상환경 + 파이썬 패키지

```
BASE -m venv .venv
PY -m pip install --upgrade pip
PY -m pip install -r requirements.txt
```
받는 양 약 100MB, 1~3분. (화면 점검용 Playwright, 그림 줄이기 Pillow, PDF·PPT 글자 뽑기 pypdf·python-pptx)

흔한 실패
- SSL·인증서 오류: 회사·학교 네트워크 탓인 경우가 많아요. 다른 네트워크로.
- 맥 `externally-managed-environment`: 가상환경 밖 파이썬으로 설치한 거예요. PY 경로(`.venv/bin/python`)로 다시.
- 윈도우 `Microsoft Visual C++ ... is required`: 설치 파일이 없는 파이썬 버전이에요. `.venv` 폴더를 지우고 파이썬 3.12로 다시 만드세요.

## 4. 화면 점검용 브라우저

만든 정리본을 폰·노트북 크기로 열어 보고 사진을 찍는 데 써요.
- **윈도우**: 엣지가 기본으로 깔려 있어서 보통 이 단계는 건너뛰어도 돼요.
- **맥**: 크롬이 있으면 건너뛰어도 돼요.
- 없거나 5단계 `check`에서 브라우저가 '없음'이면: `PY -m playwright install chromium` (약 500MB, 몇 분)

흔한 실패
- 받다가 끊김: 같은 명령을 다시 실행하세요.
- 리눅스: `PY -m playwright install --with-deps chromium` (관리자 비밀번호 필요 → 사용자가 직접)

## 5. 스킬 복사 · 점검

```
PY engine/install.py skill --app claude          (클로드 코드)
PY engine/install.py skill --app antigravity     (안티그래비티)
PY engine/install.py check
```
- `skill`은 지금 쓰는 앱 하나만 하면 돼요. 어떤 앱인지 애매하면 `--app both`.
  - 클로드 코드: `.claude/skills/jeongribon/`에 복사돼요.
  - 안티그래비티: `.agents/skills/jeongribon/`에 복사돼요.
  - 두 앱 모두 이 폴더(`jeongribon`)를 열었을 때 그 스킬을 읽어요.
- `check`가 "준비 끝"이면 다음으로. '없음' 줄이 있으면 그 줄 아래 `→` 명령을 실행하고 다시 `check`.
  '선택' 줄(녹음 받아쓰기)은 6단계에서 정해요.

## 6. 녹음 받아쓰기 (선택)

사용자에게 물어보세요: "수업 녹음 파일(m4a·mp3 등)로도 만들 거예요? 그러면 녹음을 글로 받아 적는 프로그램을 이 컴퓨터에 깔아요(약 700MB). 녹음을 안 쓰거나 받아쓰기 txt가 이미 있으면 건너뛰어도 돼요."

하기로 하면:
```
PY -m pip install -r requirements-whisper.txt
PY engine/install.py whisper
```
- 받아쓰기 프로그램 faster-whisper와 모델 whisper small(약 480MB)을 `models/`에 받아요. 몇 분 걸려요.
- 녹음은 인터넷에 올리지 않고 이 컴퓨터에서 받아 적어요. 대신 느려요: 1시간 녹음이면 컴퓨터에 따라 수십 분.
- 더 정확하게 받아 적고 싶으면(대신 더 느리고 더 큼): `PY engine/install.py whisper --model medium` (약 1.5GB). 쓸 때 `--model medium`.

흔한 실패
- `No matching distribution found for ctranslate2`(또는 av, onnxruntime): 파이썬 버전이 너무 새것이에요. `.venv`를 지우고 3.12로 3단계부터 다시.
- Hugging Face(huggingface.co) 접속이 막힌 네트워크: 다른 네트워크로. 중간에 끊기면 다시 실행하면 이어서 받아요.

## 7. 시험으로 예시 한 권 만들기

```
PY engine/build.py examples/수요와_공급 --out my_books/설치_시험/result.html
PY engine/check.py my_books/설치_시험/result.html
```
- 사용자에게: "예시 정리본을 한 권 만들어서 폰·노트북 크기로 열어 보는 중이에요. 1분쯤 걸려요."
- 성공 기준: build가 `저장: …` 줄을 내고, check의 마지막 줄이 `결과: 모두 통과`.
- 사진 한 장을 직접 봐요(볼 수 있는 앱이면): `my_books/설치_시험/_check/phone_widget_1.png` → 파랑·주황 직선 두 개와 '가격 정하기' 슬라이더가 보이면 정상.

흔한 실패
- "화면을 열어 볼 브라우저를 못 찾았어요": 4단계의 `playwright install chromium`.
- 한글이 네모(□)로 나옴: 글꼴(Pretendard)을 인터넷에서 불러와요. 인터넷 연결 확인 후 다시. 인터넷이 없어도 컴퓨터 기본 글꼴로 보여야 정상이에요.
- 아주 오래 걸림: 처음 한 번은 백신 검사 등으로 느릴 수 있어요. 기다려도 돼요.

## 8. PDF로도 뽑아 보기

```
PY engine/export_pdf.py my_books/설치_시험/result.html
```
- 성공 기준: `저장 my_books/설치_시험/result.pdf … 콘솔 오류 0` 줄이 나와요.
- PDF는 폰으로 보기·인쇄용이에요. 접힌 칸은 다 펼쳐지고, 문제는 답 없이 나오고, 정답은 맨 뒤 '정답 모음'에 모여요. 움직이는 그래프는 처음 모습으로 찍히고 밑에 'HTML에서 움직여 볼 수 있어요' 안내가 붙어요.

## 9. 끝: 사용자에게 알려 줄 것 (쉬운 말로, 짧게)

- 시험 정리본 위치: `my_books/설치_시험/result.html` (사용자가 원하면 폴더를 열거나 브라우저로 열어 주세요).
- 쓰는 법: "다음부터는 AI 앱에서 `jeongribon` 폴더를 열고, 수업 자료(PDF·PPT·필기·녹음 받아쓰기)를 넣은 뒤 **'이 자료로 정리본 만들어 줘'**라고 하면 돼요. 결과는 `my_books/` 안에 생겨요."
- 지금 이 대화에서 바로 만들고 싶다고 하면: `skills/jeongribon/SKILL.md`를 읽고 그 순서대로 하세요(스킬은 보통 폴더를 새로 열 때 잡혀요).
- 녹음 받아쓰기를 설치했는지(안 했으면 녹음 대신 받아쓰기 txt를 주면 된다는 것).
- 모델 안내를 한 번 더: 클로드 코드는 Opus 5.5 + 추론 강도 high 이상, 안티그래비티는 Gemini 4 Neon + 사고 수준 High.
- 쓴 저장 공간(대략)과, 지우는 법은 README 아래쪽에 있다는 것.

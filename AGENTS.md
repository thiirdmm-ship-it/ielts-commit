# IELTS Writing Commit — Agent Notes

## Project Type
Single-file vanilla HTML/CSS/JS web app. No build system, no package manager scripts, no tests.

## Verification
Open `index.html` directly in browser. Changes are immediately visible on refresh.

## Architecture
- **Single file**: All code lives in `index.html`
- **State**: Global variables (`essays`, `activeId`, `timer`, etc.)
- **Persistence**: LocalStorage key `dojo_v3` for drafts, `dojo_history` for 24h history
- **Export**: Google OAuth + Drive API → creates Google Docs (mimeType: `application/vnd.google-apps.document`)

## Key Data Structures
```js
// Essay object
{id, label, taskType, prompt, essay, chartImg, elapsed, selectedTask}

// LocalStorage schema (dojo_v3)
{v:3, savedAt, studentName, instructorName, targetBand, sessionNotes, activeId, selectedTask, essays}
```

## Google API Integration
- Client ID: `556922190622-p0kevo5l04gqme4lm1tv1bk0mdao2f69.apps.googleusercontent.com`
- Scope: `https://www.googleapis.com/auth/drive.file`
- Uses GSI (Google Sign-In) client for OAuth flow

## Timer Settings
- Task 1: 20 min (1200s)
- Task 2: 40 min (2400s)
- Free mode: unlimited

## Word Targets
- Task 1: 150 words
- Task 2: 250 words

## Common Edits
- UI/styling: Modify CSS in `<style>` block
- Add feature: Extend `essays` array, update `buildPanel`/`buildTab`
- Fix bug: Check event handlers and state synchronization in `onEI()`, `onTTC()`

# IELTS Writing Commit - Agent Context

## Project Overview
IELTS Writing Commit is a single-file web application (index.html) for practicing IELTS Writing exams. Built with vanilla HTML, CSS, and JavaScript. No frameworks or external dependencies except Google APIs for Drive integration.

## Architecture
- **Single File**: All HTML, CSS, JS in one index.html
- **State Management**: Global variables (essays, activeId, timer, etc.)
- **DOM Manipulation**: Direct element creation and updates
- **Persistence**: LocalStorage for drafts and history
- **APIs**: Google OAuth + Drive API for exports

## Key Components
- **Session Bar**: Date, student/instructor names, band target, notes
- **Tabs**: Multiple essay panels (add/remove/switch)
- **Essay Panel**: Prompt input, task type select, image upload (Academic), rich text editor
- **Sidebar**: Timer (20/40 min), stats, export buttons, history list
- **Modal**: History viewer
- **Toast**: Notifications

## Recent Features
- Tab key inserts 4 spaces in editor (indentation)
- Soft pastel UI theme with rounded corners and smooth transitions

## Code Guidelines
- **Vanilla JS Only**: No React/Vue/Angular
- **Clean Code**: Modern syntax (const/let, arrow functions), descriptive names, comments
- **Performance**: Debounced autosave, efficient DOM updates
- **Accessibility**: Proper labels, keyboard navigation
- **Modularity**: Group related functions, avoid global pollution

## Common Tasks
- Add features: Extend essays array, update buildPanel/buildTab
- UI changes: Modify CSS variables and classes
- Bug fixes: Check event handlers, state updates
- Refactor: Extract utilities, improve readability

## File Structure (Logical)
```
index.html
├── <head>: Fonts, Google API script
├── <body>: Topbar, session-bar, tabs-bar, app (essay-panel + sidebar), modal, toast
├── <style>: CSS variables, component styles
└── <script>: State, init, lifecycle, UI builders, handlers, APIs
```

## Quick Reference
- Essays: Array of objects {id, label, taskType, prompt, essay, chartImg, selectedTask, elapsed}
- Timer: selectedTask (1=20min, 2=40min), isRunning, timerInterval
- Word targets: 150 (Task1), 250 (Task2)
- Autosave: Every 12s, debounced on input
- Export: Plain text to Google Docs via Drive API</content>
<parameter name="filePath">/workspaces/ielts-commit/agent.md
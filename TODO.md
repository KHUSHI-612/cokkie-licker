# Convert Cookie Licker Detector to Chrome Extension

## Information Gathered
- Current app: Node.js Express server with TypeScript serving web interface for GitHub issue analysis
- Key components: server.ts (Express routes), web-tracker.ts (analysis logic), optimized-tracker.ts (optimized analysis), rate-limit-handler.ts (API throttling), demo-data.ts (sample data), utils.ts (helpers), frontend files (HTML/JS/CSS)
- Functionality: Analyzes GitHub issue assignees' activity, calculates consistency scores, detects cookie lickers

## Plan
1. Create Chrome extension manifest.json with necessary permissions
2. Create popup.html based on current index.html
3. Create popup.js based on current script.js, adapted for extension context
4. Create popup.css based on current styles.css
5. Create background.js with analysis logic from web-tracker.ts, optimized-tracker.ts, rate-limit-handler.ts
6. Adapt rate limiting and caching to use Chrome storage API
7. Include demo-data.ts logic in background script
8. Update package.json scripts for extension development
9. Test extension functionality

## Dependent Files to be edited
- Create new: manifest.json, popup.html, popup.js, popup.css, background.js
- Adapt: package.json (add extension build scripts)
- Use existing: demo-data.ts, utils.ts, web-tracker.ts, optimized-tracker.ts, rate-limit-handler.ts (adapted for browser)

## Followup steps
- Build and test the extension
- Handle Chrome extension permissions for GitHub API access
- Package extension for distribution

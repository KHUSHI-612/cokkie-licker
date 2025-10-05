// Content script for Cookie Licker Detector Chrome Extension

// Function to detect if current page is a GitHub issue
function isGitHubIssuePage() {
  return window.location.hostname === 'github.com' &&
         window.location.pathname.match(/^\/[^\/]+\/[^\/]+\/issues\/\d+$/);
}

// Function to get the current GitHub issue URL
function getCurrentIssueUrl() {
  if (isGitHubIssuePage()) {
    return window.location.href;
  }
  return null;
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getCurrentUrl') {
    sendResponse({ url: getCurrentIssueUrl() });
  }
});

// Auto-fill URL when popup opens (if on a GitHub issue page)
document.addEventListener('DOMContentLoaded', () => {
  if (isGitHubIssuePage()) {
    // Send message to popup to auto-fill the URL
    chrome.runtime.sendMessage({
      action: 'autoFillUrl',
      url: getCurrentIssueUrl()
    });
  }
});

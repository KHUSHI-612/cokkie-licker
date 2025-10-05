// Simple popup script for Cookie Licker Detector Chrome Extension
console.log('Popup script loaded successfully');

document.addEventListener('DOMContentLoaded', function() {
  const form = document.getElementById('analyzeForm');
  const loadingSpinner = document.getElementById('loadingSpinner');
  const errorMessage = document.getElementById('errorMessage');
  const results = document.getElementById('results');
  const analyzeBtn = document.getElementById('analyzeBtn');
  const issueUrlInput = document.getElementById('issueUrl');

  // Autofill the current Chrome tab URL if it's a GitHub issue
  try {
    if (issueUrlInput && typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTab = tabs && tabs[0];
        const currentUrl = activeTab && activeTab.url ? activeTab.url : '';
        const urlRegex = /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/issues\/(\d+)$/;
        if (currentUrl && urlRegex.test(currentUrl)) {
          issueUrlInput.value = currentUrl;
          issueUrlInput.placeholder = currentUrl;
        }
      });
    }
  } catch (_) {
    // Ignore Chrome API access errors (e.g., when not in extension context)
  }

  if (form) {
    form.addEventListener('submit', async function(e) {
      e.preventDefault();
      
      const issueUrl = document.getElementById('issueUrl').value;
      if (!issueUrl) {
        showError('Please enter a GitHub issue URL');
        return;
      }

      // Show loading
      showLoading();
      hideError();
      hideResults();

      try {
        // Send message to background script
        const response = await chrome.runtime.sendMessage({
          action: 'analyzeIssue',
          issueUrl: issueUrl
        });

        if (response.success) {
          showResults(response.data);
        } else {
          showError(response.error || 'Analysis failed');
        }
      } catch (error) {
        console.error('Error:', error);
        showError('Failed to analyze issue: ' + error.message);
      } finally {
        hideLoading();
      }
    });
  }

  function showLoading() {
    if (loadingSpinner) {
      loadingSpinner.classList.remove('hidden');
    }
    if (analyzeBtn) {
      analyzeBtn.disabled = true;
    }
  }

  function hideLoading() {
    if (loadingSpinner) {
      loadingSpinner.classList.add('hidden');
    }
    if (analyzeBtn) {
      analyzeBtn.disabled = false;
    }
  }

  function showError(message) {
    if (errorMessage) {
      const errorText = errorMessage.querySelector('.error-text');
      if (errorText) {
        errorText.textContent = message;
      }
      errorMessage.classList.remove('hidden');
    }
  }

  function hideError() {
    if (errorMessage) {
      errorMessage.classList.add('hidden');
    }
  }

  function showResults(data) {
    if (results) {
      results.innerHTML = `
        <!-- Issue Header -->
        <div class="issue-header">
          <div class="issue-title">${data.issue.title}</div>
          <div class="issue-meta">
            Issue #${data.issue.number} - ${data.issue.state} • 
            <a href="${data.issue.url}" target="_blank">View on GitHub</a>
          </div>
        </div>

        <!-- Summary Stats -->
        <div class="summary-stats">
          <div class="stat-card">
            <div class="stat-value">${data.summary.totalAssignees}</div>
            <div class="stat-label">Total Assignees</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${data.summary.cookieLickers}</div>
            <div class="stat-label">Cookie Lickers</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${data.summary.averageScore}%</div>
            <div class="stat-label">Average Score</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${data.summary.mostActiveUser || 'N/A'}</div>
            <div class="stat-label">Most Active</div>
          </div>
        </div>

        <!-- User Statuses -->
        <div class="users-section">
          <div class="section-title">User Analysis</div>
          ${data.userStatuses.length === 0 ? `
            <div class="empty-state">
              <i class="fas fa-users"></i>
              <p>No assignees found for this issue</p>
              <small>This issue doesn't have any assigned users to analyze</small>
            </div>
          ` : `
          <div class="user-grid">
            ${data.userStatuses.map(user => `
              <div class="user-card ${user.isCookieLicking ? 'cookie-licker' : ''}">
                <div class="user-header">
                  <div class="user-name">
                    <i class="fas fa-user"></i>
                    ${user.username}
                  </div>
                  ${user.isCookieLicking ? '<div class="cookie-badge">🍪 Cookie Licker</div>' : ''}
                </div>
                
                <div class="status-bar">${user.statusBar}</div>
                <div style="text-align: center; margin: 0.5rem 0; font-size: 0.8rem; font-weight: 600; color: #58a6ff;">
                  ${user.consistencyScore}% Consistency Score
                </div>
                
                <div class="user-stats">
                  <div class="stat">
                    <div class="stat-number">${user.baselineRate.toFixed(2)}</div>
                    <div class="stat-text">Baseline Rate<br>(commits/week)</div>
                  </div>
                  <div class="stat">
                    <div class="stat-number">${user.currentRate.toFixed(2)}</div>
                    <div class="stat-text">Current Rate<br>(commits/week)</div>
                  </div>
                  <div class="stat">
                    <div class="stat-number">${user.lastActivity ? new Date(user.lastActivity).toLocaleDateString() : 'Never'}</div>
                    <div class="stat-text">Last Activity</div>
                  </div>
                  <div class="stat">
                    <div class="stat-number">${Math.round(user.prDurationHours / 24)}d</div>
                    <div class="stat-text">Days Active</div>
                  </div>
                </div>

                <!-- Score Breakdown -->
                <div class="reasoning-section">
                  <div class="reasoning-header" onclick="toggleReasoning(this)">
                    <span class="reasoning-title">Score Breakdown</span>
                    <button class="toggle-reasoning">
                      <i class="fas fa-chevron-down"></i>
                    </button>
                  </div>
                  <div class="reasoning-details" style="display: none;">
                    ${user.scoreBreakdown.pointsAwarded.length > 0 ? `
                      <div class="points-section points-awarded">
                        <h4><i class="fas fa-plus-circle"></i> Points Awarded</h4>
                        <ul>
                          ${user.scoreBreakdown.pointsAwarded.map(point => `
                            <li>
                              <span class="points">+${point.points}</span>
                              <span class="reason">${point.reason}</span>
                            </li>
                          `).join('')}
                        </ul>
                      </div>
                    ` : ''}
                    
                    ${user.scoreBreakdown.pointsDeducted.length > 0 ? `
                      <div class="points-section points-deducted">
                        <h4><i class="fas fa-minus-circle"></i> Points Deducted</h4>
                        <ul>
                          ${user.scoreBreakdown.pointsDeducted.map(point => `
                            <li>
                              <span class="points">-${point.points}</span>
                              <span class="reason">${point.reason}</span>
                            </li>
                          `).join('')}
                        </ul>
                      </div>
                    ` : ''}
                    
                    <div class="scoring-summary">
                      <div class="summary-line final-score">
                        <span>Final Score</span>
                        <span class="score">${user.scoreBreakdown.finalScore}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
          `}
        </div>

        ${data.linkedPRs && data.linkedPRs.length > 0 ? `
          <!-- Linked PRs -->
          <div class="prs-section">
            <div class="section-title">Linked Pull Requests</div>
            <div class="pr-list">
              ${data.linkedPRs.map(pr => `
                <div class="pr-item">
                  <a href="${pr.url}" target="_blank" class="pr-number">#${pr.number}</a>
                  <div class="pr-details">
                    <div class="pr-title">${pr.title}</div>
                    <div class="pr-meta">by ${pr.author} • ${new Date(pr.created_at).toLocaleDateString()}</div>
                  </div>
                  <div class="pr-state ${pr.state}">${pr.state}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      `;
      results.classList.remove('hidden');
      results.classList.add('fade-in');
      
      // Add click handlers for collapsible sections
      addCollapsibleHandlers();
    }
  }

  function hideResults() {
    if (results) {
      results.classList.add('hidden');
    }
  }

  // Add collapsible functionality
  function addCollapsibleHandlers() {
    const reasoningHeaders = document.querySelectorAll('.reasoning-header');
    reasoningHeaders.forEach(header => {
      header.addEventListener('click', function() {
        const details = this.nextElementSibling;
        const icon = this.querySelector('.toggle-reasoning i');
        
        if (details.style.display === 'none') {
          details.style.display = 'block';
          icon.style.transform = 'rotate(180deg)';
        } else {
          details.style.display = 'none';
          icon.style.transform = 'rotate(0deg)';
        }
      });
    });
  }

  // Global function for inline onclick handlers
  window.toggleReasoning = function(header) {
    const details = header.nextElementSibling;
    const icon = header.querySelector('.toggle-reasoning i');
    
    if (details.style.display === 'none') {
      details.style.display = 'block';
      icon.style.transform = 'rotate(180deg)';
    } else {
      details.style.display = 'none';
      icon.style.transform = 'rotate(0deg)';
    }
  };
});

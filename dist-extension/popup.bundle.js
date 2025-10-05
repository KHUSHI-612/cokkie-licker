/******/ (() => { // webpackBootstrap
var __webpack_exports__ = {};
function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var e, t, r = "function" == typeof Symbol ? Symbol : {}, n = r.iterator || "@@iterator", o = r.toStringTag || "@@toStringTag"; function i(r, n, o, i) { var c = n && n.prototype instanceof Generator ? n : Generator, u = Object.create(c.prototype); return _regeneratorDefine2(u, "_invoke", function (r, n, o) { var i, c, u, f = 0, p = o || [], y = !1, G = { p: 0, n: 0, v: e, a: d, f: d.bind(e, 4), d: function d(t, r) { return i = t, c = 0, u = e, G.n = r, a; } }; function d(r, n) { for (c = r, u = n, t = 0; !y && f && !o && t < p.length; t++) { var o, i = p[t], d = G.p, l = i[2]; r > 3 ? (o = l === n) && (u = i[(c = i[4]) ? 5 : (c = 3, 3)], i[4] = i[5] = e) : i[0] <= d && ((o = r < 2 && d < i[1]) ? (c = 0, G.v = n, G.n = i[1]) : d < l && (o = r < 3 || i[0] > n || n > l) && (i[4] = r, i[5] = n, G.n = l, c = 0)); } if (o || r > 1) return a; throw y = !0, n; } return function (o, p, l) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && d(p, l), c = p, u = l; (t = c < 2 ? e : u) || !y;) { i || (c ? c < 3 ? (c > 1 && (G.n = -1), d(c, u)) : G.n = u : G.v = u); try { if (f = 2, i) { if (c || (o = "next"), t = i[o]) { if (!(t = t.call(i, u))) throw TypeError("iterator result is not an object"); if (!t.done) return t; u = t.value, c < 2 && (c = 0); } else 1 === c && (t = i["return"]) && t.call(i), c < 2 && (u = TypeError("The iterator does not provide a '" + o + "' method"), c = 1); i = e; } else if ((t = (y = G.n < 0) ? u : r.call(n, G)) !== a) break; } catch (t) { i = e, c = 1, u = t; } finally { f = 1; } } return { value: t, done: y }; }; }(r, o, i), !0), u; } var a = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} t = Object.getPrototypeOf; var c = [][n] ? t(t([][n]())) : (_regeneratorDefine2(t = {}, n, function () { return this; }), t), u = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(c); function f(e) { return Object.setPrototypeOf ? Object.setPrototypeOf(e, GeneratorFunctionPrototype) : (e.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(e, o, "GeneratorFunction")), e.prototype = Object.create(u), e; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(u, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, o, "GeneratorFunction"), _regeneratorDefine2(u), _regeneratorDefine2(u, o, "Generator"), _regeneratorDefine2(u, n, function () { return this; }), _regeneratorDefine2(u, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: f }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
// DOM elements
var form = document.getElementById('analyzeForm');
var issueUrlInput = document.getElementById('issueUrl');
var analyzeBtn = document.getElementById('analyzeBtn');
var loadingSpinner = document.getElementById('loadingSpinner');
var errorMessage = document.getElementById('errorMessage');
var results = document.getElementById('results');

// Event listeners
form.addEventListener('submit', handleFormSubmit);

// Handle form submission
function handleFormSubmit(_x) {
  return _handleFormSubmit.apply(this, arguments);
} // Analyze the GitHub issue
function _handleFormSubmit() {
  _handleFormSubmit = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee(event) {
    var issueUrl, urlRegex;
    return _regenerator().w(function (_context) {
      while (1) switch (_context.n) {
        case 0:
          event.preventDefault();
          issueUrl = issueUrlInput.value.trim();
          if (issueUrl) {
            _context.n = 1;
            break;
          }
          showError('Please enter a GitHub issue URL');
          return _context.a(2);
        case 1:
          // Validate URL format
          urlRegex = /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/issues\/(\d+)$/;
          if (urlRegex.test(issueUrl)) {
            _context.n = 2;
            break;
          }
          showError('Invalid GitHub issue URL format. Expected: https://github.com/owner/repo/issues/123');
          return _context.a(2);
        case 2:
          _context.n = 3;
          return analyzeIssue(issueUrl);
        case 3:
          return _context.a(2);
      }
    }, _callee);
  }));
  return _handleFormSubmit.apply(this, arguments);
}
function analyzeIssue(_x2) {
  return _analyzeIssue.apply(this, arguments);
} // Display analysis results
function _analyzeIssue() {
  _analyzeIssue = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2(issueUrl) {
    var response, _t;
    return _regenerator().w(function (_context2) {
      while (1) switch (_context2.p = _context2.n) {
        case 0:
          _context2.p = 0;
          showLoading();
          hideError();
          hideResults();

          // Send message to background script
          _context2.n = 1;
          return chrome.runtime.sendMessage({
            action: 'analyzeIssue',
            issueUrl: issueUrl
          });
        case 1:
          response = _context2.v;
          if (!response.success) {
            _context2.n = 2;
            break;
          }
          displayResults(response.data, response.demo, response.rateLimited, response.message);
          _context2.n = 3;
          break;
        case 2:
          throw new Error(response.error || 'Analysis failed');
        case 3:
          _context2.n = 5;
          break;
        case 4:
          _context2.p = 4;
          _t = _context2.v;
          console.error('Analysis error:', _t);
          showError(_t.message);
        case 5:
          _context2.p = 5;
          hideLoading();
          return _context2.f(5);
        case 6:
          return _context2.a(2);
      }
    }, _callee2, null, [[0, 4, 5, 6]]);
  }));
  return _analyzeIssue.apply(this, arguments);
}
function displayResults(data) {
  var isDemo = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : false;
  var rateLimited = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : false;
  var message = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : null;
  var issue = data.issue,
    repository = data.repository,
    userStatuses = data.userStatuses,
    summary = data.summary,
    linkedPRs = data.linkedPRs;
  var demoNotice = '';
  if (isDemo) {
    if (rateLimited) {
      demoNotice = "\n                <div class=\"demo-notice rate-limited\">\n                    <i class=\"fas fa-exclamation-triangle\"></i>\n                    <div>\n                        <strong>Rate Limit Reached</strong><br>\n                        ".concat(message || 'GitHub API rate limit exceeded. Showing demo data instead.', "\n                        <br><small>Try again later or add a GitHub token in extension options.</small>\n                    </div>\n                </div>\n            ");
    } else {
      demoNotice = "\n                <div class=\"demo-notice demo-mode\">\n                    <i class=\"fas fa-info-circle\"></i>\n                    <div>\n                        <strong>Demo Mode</strong><br>\n                        This is sample data for demonstration purposes.\n                        Try a real GitHub issue URL to analyze actual data.\n                    </div>\n                </div>\n            ";
    }
  }
  results.innerHTML = "\n        <div class=\"issue-header\">\n            <h2 class=\"issue-title\">".concat(escapeHtml(issue.title), " ").concat(isDemo ? '(Demo)' : '', "</h2>\n            <div class=\"issue-meta\">\n                <a href=\"").concat(issue.url, "\" target=\"_blank\" rel=\"noopener\">\n                    ").concat(repository.owner, "/").concat(repository.repo, "#").concat(issue.number, "\n                </a> \u2022\n                Created ").concat(formatDate(issue.createdAt), " \u2022\n                Status: ").concat(issue.state, "\n            </div>\n        </div>\n\n        ").concat(demoNotice, "\n\n        ").concat(generateSummaryStats(summary), "\n\n        ").concat(userStatuses.length > 0 ? generateUsersSection(userStatuses) : generateEmptyUsersState(), "\n\n        ").concat(linkedPRs.length > 0 ? generatePRsSection(linkedPRs) : '', "\n    ");
  showResults();
}

// Generate summary statistics
function generateSummaryStats(summary) {
  return "\n        <div class=\"summary-stats\">\n            <div class=\"stat-card\">\n                <div class=\"stat-value\">".concat(summary.totalAssignees, "</div>\n                <div class=\"stat-label\">Total Assignees</div>\n            </div>\n            <div class=\"stat-card\">\n                <div class=\"stat-value\">").concat(summary.cookieLickers, "</div>\n                <div class=\"stat-label\">Cookie Lickers</div>\n            </div>\n            <div class=\"stat-card\">\n                <div class=\"stat-value\">").concat(summary.averageScore, "</div>\n                <div class=\"stat-label\">Average Score</div>\n            </div>\n            ").concat(summary.mostActiveUser ? "\n                <div class=\"stat-card\">\n                    <div class=\"stat-value\">@".concat(summary.mostActiveUser, "</div>\n                    <div class=\"stat-label\">Most Active</div>\n                </div>\n            ") : '', "\n        </div>\n    ");
}

// Generate users section
function generateUsersSection(userStatuses) {
  return "\n        <div class=\"users-section\">\n            <h3 class=\"section-title\">\uD83D\uDC65 Assigned Users Analysis</h3>\n            <div class=\"user-grid\">\n                ".concat(userStatuses.map(function (user) {
    return generateUserCard(user);
  }).join(''), "\n            </div>\n        </div>\n    ");
}

// Generate individual user card
function generateUserCard(user) {
  var durationDays = (user.prDurationHours / 24).toFixed(1);
  return "\n        <div class=\"user-card ".concat(user.isCookieLicking ? 'cookie-licker' : '', "\">\n            <div class=\"user-header\">\n                <div class=\"user-name\">\n                    @").concat(escapeHtml(user.username), "\n                    ").concat(user.isCookieLicking ? '<span class="cookie-badge">🍪 Cookie Licker</span>' : '', "\n                </div>\n            </div>\n\n            <div class=\"status-bar\">").concat(user.statusBar, " (").concat(user.consistencyScore, "/100)</div>\n\n            ").concat(user.scoreBreakdown ? generateReasoningSection(user.scoreBreakdown) : '', "\n\n            <div class=\"user-stats\">\n                <div class=\"stat\">\n                    <div class=\"stat-number\">").concat(durationDays, "</div>\n                    <div class=\"stat-text\">Days Active</div>\n                </div>\n                <div class=\"stat\">\n                    <div class=\"stat-number\">").concat(user.currentRate.toFixed(2), "</div>\n                    <div class=\"stat-text\">Current Rate</div>\n                </div>\n                <div class=\"stat\">\n                    <div class=\"stat-number\">").concat(user.baselineRate.toFixed(2), "</div>\n                    <div class=\"stat-text\">Baseline Rate</div>\n                </div>\n                ").concat(user.lastActivity ? "\n                    <div class=\"stat\">\n                        <div class=\"stat-number\">".concat(formatRelativeTime(user.lastActivity), "</div>\n                        <div class=\"stat-text\">Last Activity</div>\n                    </div>\n                ") : '', "\n                ").concat(user.lastCommitDate ? "\n                    <div class=\"stat\">\n                        <div class=\"stat-number\">".concat(formatRelativeTime(user.lastCommitDate), "</div>\n                        <div class=\"stat-text\">Last Commit</div>\n                    </div>\n                ") : '', "\n                ").concat(user.assignmentDate ? "\n                    <div class=\"stat\">\n                        <div class=\"stat-number\">".concat(formatRelativeTime(user.assignmentDate), "</div>\n                        <div class=\"stat-text\">Assigned</div>\n                    </div>\n                ") : '', "\n            </div>\n\n            ").concat(user.commits.length > 0 ? generateCommitsSection(user.commits) : '', "\n        </div>\n    ");
}

// Generate reasoning section for scoring
function generateReasoningSection(scoreBreakdown) {
  var totalAwarded = scoreBreakdown.pointsAwarded.reduce(function (sum, item) {
    return sum + item.points;
  }, 0);
  var totalDeducted = scoreBreakdown.pointsDeducted.reduce(function (sum, item) {
    return sum + item.points;
  }, 0);
  return "\n        <div class=\"reasoning-section\">\n            <div class=\"reasoning-header\">\n                <span class=\"reasoning-title\">\uD83C\uDFAF Scoring Breakdown</span>\n                <button class=\"toggle-reasoning\" onclick=\"toggleReasoning(this)\">\n                    <i class=\"fas fa-chevron-down\"></i>\n                </button>\n            </div>\n            <div class=\"reasoning-details\" style=\"display: none;\">\n                ".concat(scoreBreakdown.pointsAwarded.length > 0 ? "\n                    <div class=\"points-section points-awarded\">\n                        <h4><i class=\"fas fa-plus-circle\"></i> Points Awarded</h4>\n                        <ul>\n                            ".concat(scoreBreakdown.pointsAwarded.map(function (item) {
    return "\n                                <li>\n                                    <span class=\"points\">+".concat(item.points, "</span>\n                                    <span class=\"reason\">").concat(escapeHtml(item.reason), "</span>\n                                </li>\n                            ");
  }).join(''), "\n                        </ul>\n                    </div>\n                ") : '', "\n                ").concat(scoreBreakdown.pointsDeducted.length > 0 ? "\n                    <div class=\"points-section points-deducted\">\n                        <h4><i class=\"fas fa-minus-circle\"></i> Points Deducted</h4>\n                        <ul>\n                            ".concat(scoreBreakdown.pointsDeducted.map(function (item) {
    return "\n                                <li>\n                                    <span class=\"points\">-".concat(item.points, "</span>\n                                    <span class=\"reason\">").concat(escapeHtml(item.reason), "</span>\n                                </li>\n                            ");
  }).join(''), "\n                        </ul>\n                    </div>\n                ") : '', "\n                <div class=\"scoring-summary\">\n                    <div class=\"summary-line\">\n                        <span>Total Awarded:</span> <span class=\"awarded\">+").concat(totalAwarded, "</span>\n                    </div>\n                    <div class=\"summary-line\">\n                        <span>Total Deducted:</span> <span class=\"deducted\">-").concat(totalDeducted, "</span>\n                    </div>\n                    <div class=\"summary-line final-score\">\n                        <span>Final Score:</span> <span class=\"score\">").concat(scoreBreakdown.finalScore, "/100</span>\n                    </div>\n                </div>\n            </div>\n        </div>\n    ");
}

// Generate commits section for a user
function generateCommitsSection(commits) {
  return "\n        <div class=\"commits-section\">\n            <div class=\"commits-title\">\uD83D\uDD28 Recent Issue Commits</div>\n            <ul class=\"commit-list\">\n                ".concat(commits.map(function (commit) {
    return "\n                    <li class=\"commit-item\">\n                        <a href=\"".concat(commit.url, "\" target=\"_blank\" rel=\"noopener\" class=\"commit-hash\">\n                            ").concat(commit.sha.substring(0, 7), "\n                        </a>\n                        <div class=\"commit-details\">\n                            <div class=\"commit-message\">").concat(escapeHtml(commit.message.split('\n')[0]), "</div>\n                            <div class=\"commit-date\">").concat(formatRelativeTime(commit.date), "</div>\n                        </div>\n                    </li>\n                ");
  }).join(''), "\n            </ul>\n        </div>\n    ");
}

// Generate empty users state
function generateEmptyUsersState() {
  return "\n        <div class=\"users-section\">\n            <div class=\"empty-state\">\n                <i class=\"fas fa-users\"></i>\n                <h3>No Assignees Found</h3>\n                <p>This issue doesn't have any assigned users to analyze.</p>\n            </div>\n        </div>\n    ";
}

// Generate PRs section
function generatePRsSection(linkedPRs) {
  return "\n        <div class=\"prs-section\">\n            <h3 class=\"section-title\">\uD83D\uDD04 Linked Pull Requests</h3>\n            <div class=\"pr-list\">\n                ".concat(linkedPRs.map(function (pr) {
    return "\n                    <div class=\"pr-item\">\n                        <a href=\"".concat(pr.url, "\" target=\"_blank\" rel=\"noopener\" class=\"pr-number\">\n                            #").concat(pr.number, "\n                        </a>\n                        <div class=\"pr-details\">\n                            <div class=\"pr-title\">").concat(escapeHtml(pr.title), "</div>\n                            <div class=\"pr-meta\">by @").concat(escapeHtml(pr.author), "</div>\n                        </div>\n                        <span class=\"pr-state ").concat(pr.state, "\">").concat(pr.state, "</span>\n                    </div>\n                ");
  }).join(''), "\n            </div>\n        </div>\n    ");
}

// Utility functions
function showLoading() {
  loadingSpinner.classList.remove('hidden');
  analyzeBtn.disabled = true;
  analyzeBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
}
function hideLoading() {
  loadingSpinner.classList.add('hidden');
  analyzeBtn.disabled = false;
  analyzeBtn.innerHTML = '<i class="fas fa-search"></i> Analyze';
}
function showError(message) {
  errorMessage.querySelector('.error-text').textContent = message;
  errorMessage.classList.remove('hidden');

  // Auto-hide error after 10 seconds
  setTimeout(function () {
    hideError();
  }, 10000);
}
function hideError() {
  errorMessage.classList.add('hidden');
}
function showResults() {
  results.classList.remove('hidden');

  // Smooth scroll to results
  results.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}
function hideResults() {
  results.classList.add('hidden');
}
function escapeHtml(text) {
  var div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
function formatDate(dateString) {
  var date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}
function formatRelativeTime(dateString) {
  var date = new Date(dateString);
  var now = new Date();
  var diffMs = now - date;
  var diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  var diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  var diffMins = Math.floor(diffMs / (1000 * 60));
  if (diffDays > 0) {
    return "".concat(diffDays, " day").concat(diffDays > 1 ? 's' : '', " ago");
  } else if (diffHours > 0) {
    return "".concat(diffHours, " hour").concat(diffHours > 1 ? 's' : '', " ago");
  } else if (diffMins > 0) {
    return "".concat(diffMins, " min").concat(diffMins > 1 ? 's' : '', " ago");
  } else {
    return 'just now';
  }
}

// Toggle reasoning details visibility
function toggleReasoning(button) {
  var reasoningDetails = button.closest('.reasoning-section').querySelector('.reasoning-details');
  var icon = button.querySelector('i');
  if (reasoningDetails.style.display === 'none') {
    reasoningDetails.style.display = 'block';
    icon.classList.remove('fa-chevron-down');
    icon.classList.add('fa-chevron-up');
  } else {
    reasoningDetails.style.display = 'none';
    icon.classList.remove('fa-chevron-up');
    icon.classList.add('fa-chevron-down');
  }
}

// Pre-fill with demo URL for demonstration
window.addEventListener('load', function () {
  if (!issueUrlInput.value) {
    issueUrlInput.value = 'https://github.com/demo/awesome-project/issues/42';
    issueUrlInput.placeholder = 'https://github.com/demo/awesome-project/issues/42';
  }
});
window.popup = __webpack_exports__;
/******/ })()
;
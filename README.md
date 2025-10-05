# 🍪 Cookie Licker Detector

A web application built with Express and TypeScript that analyzes GitHub issues to detect "cookie lickers" - users who are assigned to issues but don't make progress. The app calculates consistency scores based on commit activity and provides visual status updates.

## ✨ Features

- **Automatic Monitoring**: Tracks all assigned users on GitHub issues
- **Consistency Scoring**: Calculates scores (0-100) based on commit activity vs baseline
- **Visual Status Bars**: Provides visual progress indicators `[▮▮▮▮▮▮▮▯▯▯]`
- **Cookie Licking Detection**: Identifies users with prolonged inactivity
- **Timeline Generation**: Shows detailed commit history for any user
- **Smart PR Linking**: Automatically links pull requests to issues

## 🔧 How It Works

### Consistency Score Calculation

The bot calculates a consistency score (0-100) for each assigned user based on:

1. **Baseline Activity** (90 days): Average commits per week over the last 90 days
2. **Current Activity**: Commits related to the specific issue
3. **Duration Penalty**: Time elapsed since assignment or last activity

**Scoring Formula:**
- Start at 100 points
- **Activity Penalty**: Up to -50 points if current activity < baseline activity
- **Duration Penalty**: -5 points per day after 72 hours (max -50 points)

### Cookie Licking Detection

A user is flagged as "cookie licking" when:
- **Duration**: >7 days since assignment/last activity
- **Score**: Consistency score <30

## 🚀 Quick Start

**Just want to try it out?** 
1. Clone and run: `git clone <repo> && cd cookie-licker-detector && npm install && npm start`
2. Visit http://localhost:3000
3. Try the demo URL: `https://github.com/demo/awesome-project/issues/42`
4. Or use any real GitHub issue URL!

## 📋 Setup Instructions

### Prerequisites

- Node.js 18 or higher
- Optional: GitHub Personal Access Token (for higher API limits)

### 1. Clone and Install

```bash
git clone https://github.com/your-username/cookie-licker-detector.git
cd cookie-licker-detector
npm install
```

### 2. Optional: Get a GitHub Token (Recommended)

To avoid rate limits (60 requests/hour → 5000 requests/hour), get a GitHub token:

1. Go to [GitHub Personal Access Tokens](https://github.com/settings/tokens)
2. Click **"Generate new token (classic)"**
3. Select scopes:
   - `public_repo` (for public repositories)
   - `repo` (if you want to analyze private repositories)
4. Generate and copy the token

### 3. Configure Environment Variables (Optional)

For higher API rate limits, create a `.env` file:
```bash
cp .env.example .env
```

Edit `.env` with your GitHub token:

```env
# Optional: GitHub Personal Access Token for higher rate limits
GITHUB_TOKEN=ghp_your_token_here

# Port for the web server (optional)
PORT=3000
```

**Note**: The app works without a token but with limited requests (60/hour vs 5000/hour).

### 4. Build and Run

```bash
# Build and start
npm run build
npm start

# For development (with auto-reload)
npm run dev
```

### 5. Open Your Browser

Visit http://localhost:3000 and start analyzing GitHub issues!

## 📝 Usage

### Web Interface

1. **Enter a GitHub Issue URL**: Paste any GitHub issue URL like `https://github.com/owner/repo/issues/123`
2. **Click Analyze**: The app will analyze all assigned users
3. **View Results**: See consistency scores, activity timelines, and cookie licker detection

### Demo Mode

Try these URLs to see the app in action:
- `https://github.com/demo/awesome-project/issues/42` - Shows demo data
- Any real GitHub issue URL - Analyzes actual data

### Rate Limits

- **Without Token**: 60 requests per hour
- **With Token**: 5000 requests per hour
- **Rate Limited?**: App automatically shows demo data with explanation

### Status Update Format

The bot posts comments like this:

```markdown
## 🍪 Cookie Licker Detector - Status Update

### Assigned Users Status

**@johnsmith** 
- Status: [▮▮▮▮▮▮▮▯▯▯] (70/100)
- Duration: 3.2 days since assignment/last activity
- Activity: 2.50 commits/week (baseline: 4.20)

**@janedoe** 🍪🚨
- Status: [▮▮▯▯▯▯▯▯▯▯] (20/100)
- Duration: 8.5 days since assignment/last activity
- Activity: 0.10 commits/week (baseline: 3.80)
- ⚠️ **Cookie Licking Detected!** Low activity (20/100) for 8.5 days

### 🚨 Summary
**1** user(s) detected with potential cookie licking behavior:
- @janedoe

---
💡 *To view a detailed timeline for any user, comment: `@cookie-licker-detector timeline @username`*
```

## 🛠 Development

### Project Structure

```
cookie-licker-detector/
├── src/
│   ├── index.ts          # Main entry point with event handlers
│   └── tracker.ts        # Core logic for tracking users
├── lib/                  # Compiled JavaScript (auto-generated)
├── package.json          # Dependencies and scripts
├── tsconfig.json         # TypeScript configuration
├── app.yml              # GitHub App manifest
└── .env                 # Environment variables (create from .env.example)
```

### Available Scripts

- `npm start` - Run the compiled application
- `npm run build` - Compile TypeScript to JavaScript
- `npm run dev` - Development mode with auto-reload
- `npm test` - Run tests (when available)
- `npm run lint` - Run ESLint

### Key Functions

**In `src/tracker.ts`:**
- `assessUserStatus()` - Main function to evaluate a user's status
- `generateStatusBar()` - Creates visual progress bars
- `postStatusUpdate()` - Posts status comments to issues
- `generateTimelineComment()` - Creates detailed timelines

## 🚢 Deployment

### Using Heroku

1. Create a new Heroku app:
   ```bash
   heroku create your-app-name
   ```

2. Set environment variables:
   ```bash
   heroku config:set APP_ID=your_app_id
   heroku config:set WEBHOOK_SECRET=your_webhook_secret
   heroku config:set PRIVATE_KEY="$(cat private-key.pem)"
   ```

3. Deploy:
   ```bash
   git push heroku main
   ```

4. Update your GitHub App's webhook URL to: `https://your-app-name.herokuapp.com/`

### Using Other Platforms

The app can be deployed to any Node.js hosting platform:
- Vercel
- Netlify Functions
- AWS Lambda
- Google Cloud Functions
- Digital Ocean App Platform

## ⚙️ Configuration

### Customizing Detection Thresholds

You can modify the detection logic in `src/tracker.ts`:

```typescript
// Cookie licking detection (line ~42)
const isCookieLicking = prDurationHours > 168 && consistencyScore < 30; // 7 days and low score

// Duration penalty (line ~278)
const durationPenalty = Math.min(50, excessDays * 5); // 5 points per day
```

### Customizing Visual Elements

- **Status Bar**: Modify `generateStatusBar()` function
- **Comment Format**: Update `generateStatusComment()` function
- **Detection Messages**: Change text in the comment generation logic

## 🧪 Testing

Create test issues in a repository where the bot is installed:

1. Create an issue
2. Assign yourself or others to the issue
3. Make some commits that reference the issue (e.g., "Fix for #123")
4. Observe the bot's status updates

## 📊 Monitoring

The bot logs all activities. Check your hosting platform's logs to monitor:
- Event processing
- API calls to GitHub
- Error messages
- Performance metrics

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Troubleshooting

### Common Issues

**Bot not responding to events:**
- Check webhook URL is correct
- Verify webhook secret matches
- Ensure proper permissions are set
- Check application logs for errors

**Build errors:**
- Run `npm install` to ensure all dependencies are installed
- Check Node.js version (requires 18+)
- Verify TypeScript configuration

**Permission errors:**
- Ensure the GitHub App has proper repository permissions
- Check if the app is installed on the correct repositories
- Verify the private key is correct

### Getting Help

- Create an issue on GitHub
- Check the [Probot documentation](https://probot.github.io/)
- Review GitHub App development guides

## 🎯 Roadmap

- [ ] Dashboard for viewing statistics across repositories
- [ ] Slack/Discord integration for notifications
- [ ] Customizable thresholds per repository
- [ ] Machine learning-based activity predictions
- [ ] Integration with project management tools
- [ ] Mobile app for quick status checks
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateStatusBar = generateStatusBar;
/**
 * Generates a visual status bar from a score (0-100)
 */
function generateStatusBar(score) {
    const segments = 10;
    const filledSegments = Math.round((score / 100) * segments);
    const emptySegments = segments - filledSegments;
    const filled = '▮'.repeat(filledSegments);
    const empty = '▯'.repeat(emptySegments);
    return `[${filled}${empty}]`;
}
//# sourceMappingURL=utils.js.map
#!/usr/bin/env node
/**
 * Expose the project skills in `.agents/skills/` to Claude Code.
 *
 * `.agents/skills/` is the single source of truth for project skills.
 * Claude Code discovers project skills in `.claude/skills/`, so this script
 * points `.claude/skills` at `.agents/skills`:
 *
 * - Windows: a directory junction (requires no admin rights or Developer Mode).
 * - macOS / Linux: a relative symlink (`../.agents/skills`).
 *
 * The link is git-ignored so checkouts never commit symlinks. Safe to run
 * repeatedly. Invoked automatically by `.claude/settings.json` (`SessionStart`).
 *
 * If `.claude/skills` is already a real directory, it is left untouched with a
 * warning so personal skills are never overwritten.
 */

const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");

function isLink(targetPath) {
    try {
        return fs.lstatSync(targetPath).isSymbolicLink();
    } catch {
        return false;
    }
}

function samePlace(a, b) {
    try {
        const realA = fs.realpathSync(a);
        const realB = fs.realpathSync(b);
        return process.platform === "win32"
            ? realA.toLowerCase() === realB.toLowerCase()
            : realA === realB;
    } catch {
        return false;
    }
}

function removeLink(linkPath) {
    if (process.platform === "win32") {
        // Removing a Windows directory junction via rmdirSync never touches its target.
        fs.rmdirSync(linkPath);
    } else {
        fs.unlinkSync(linkPath);
    }
}

function makeLink(linkPath, targetPath) {
    fs.mkdirSync(path.dirname(linkPath), { recursive: true });
    if (process.platform === "win32") {
        fs.symlinkSync(path.resolve(targetPath), linkPath, "junction");
    } else {
        const relTarget = path.relative(path.dirname(linkPath), targetPath);
        fs.symlinkSync(relTarget, linkPath, "dir");
    }
}

/**
 * Point `<rootDir>/.claude/skills` at `<rootDir>/.agents/skills`.
 * @param {string} [rootDir]
 * @returns {"linked" | "relinked" | "ok" | "kept-folder" | "no-skills"}
 */
function linkSkills(rootDir = ROOT_DIR) {
    const target = path.join(rootDir, ".agents", "skills");
    const link = path.join(rootDir, ".claude", "skills");

    if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
        return "no-skills";
    }

    if (isLink(link)) {
        if (samePlace(link, target)) {
            return "ok";
        }
        removeLink(link);
        makeLink(link, target);
        return "relinked";
    }

    if (fs.existsSync(link)) {
        return "kept-folder";
    }

    makeLink(link, target);
    return "linked";
}

function main() {
    try {
        const result = linkSkills();
        if (result === "linked" || result === "relinked") {
            console.log(
                "Linked .claude/skills to .agents/skills. Future sessions will load the project skills."
            );
        } else if (result === "kept-folder") {
            console.error(
                "link-skills: .claude/skills is a real folder, so it was left alone. " +
                    "Move anything you need out of it and delete it to load skills from .agents/skills."
            );
        }
    } catch (err) {
        console.error(
            `link-skills: could not link .claude/skills to .agents/skills: ${err.message}`
        );
    }
    return 0; // Never block a session start over skill linking.
}

if (require.main === module) {
    process.exit(main());
}

module.exports = { linkSkills, makeLink, isLink };

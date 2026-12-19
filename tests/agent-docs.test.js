/**
 * Keep shared agent docs, project skills, and skill linking consistent.
 *
 * AGENTS.md is the root operational guide and lists every project skill in its
 * "Project Skills" table. Claude Code discovers skills through a git-ignored
 * `.claude/skills` link created by `scripts/link-skills.js`. These checks fail
 * immediately whenever any of that drifts.
 */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { linkSkills, makeLink } = require("../scripts/link-skills");

const REPO_ROOT = path.resolve(__dirname, "..");
const SKILLS_DIR = path.join(REPO_ROOT, ".agents", "skills");
const AGENTS_MD = path.join(REPO_ROOT, "AGENTS.md");
const DOCS_DIR = path.join(REPO_ROOT, "docs");

// Keep root AGENTS.md comfortably inside every agent harness's prompt cap
// (Antigravity truncates rule files at 24 KB; Codex caps at 32 KiB;
// Claude Code recommends <= 200 lines).
const MAX_AGENTS_MD_BYTES = 12_000;
const MAX_AGENTS_MD_LINES = 180;
const MAX_AGENTS_MD_LINE_BYTES = 600;

// Protective bounds for on-demand skills; bulky reference tables belong in docs/.
const MAX_SKILL_MD_BYTES = 20_000;
const MAX_SKILL_MD_LINES = 250;
const MAX_SKILL_DESC_CHARS = 1_024;

function getSkillFiles() {
    if (!fs.existsSync(SKILLS_DIR)) return [];
    return fs
        .readdirSync(SKILLS_DIR, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => path.join(SKILLS_DIR, entry.name, "SKILL.md"))
        .filter(skillPath => fs.existsSync(skillPath))
        .sort();
}

function getListedSkills() {
    const text = fs.readFileSync(AGENTS_MD, "utf8");
    const parts = text.split("Project Skills");
    assert.ok(parts.length >= 2, 'AGENTS.md missing "Project Skills" section');
    const names = new Set();
    for (const line of parts[1].split(/\r?\n/)) {
        if (line.startsWith("|") && !line.startsWith("| :") && !line.includes("Skill")) {
            const firstCell = line.split("|")[1] || "";
            for (const match of firstCell.matchAll(/`([^`]+)`/g)) {
                names.add(match[1]);
            }
        } else if (names.size > 0 && !line.startsWith("|")) {
            break;
        }
    }
    return names;
}

function extractSkillFrontmatter(skillPath) {
    const text = fs.readFileSync(skillPath, "utf8");
    const parts = text.split("---");
    assert.ok(
        text.startsWith("---") && parts.length >= 3,
        `${skillPath} missing YAML frontmatter`
    );
    const fm = parts[1];
    const nameMatch = fm.match(/^name:\s*(.+)$/m);
    assert.ok(nameMatch, `${skillPath} frontmatter missing name`);
    const name = nameMatch[1].trim().replace(/^['"]|['"]$/g, "");

    const descLines = [];
    let inDesc = false;
    for (const line of fm.split(/\r?\n/)) {
        if (/^description:\s*/.test(line)) {
            inDesc = true;
            const rest = line.slice(line.indexOf(":") + 1).trim();
            if ([">", ">-", "|", "|-"].includes(rest)) continue;
            if (rest) {
                assert.ok(
                    !rest.includes(" #") || rest.startsWith('"') || rest.startsWith("'"),
                    `${skillPath}: unquoted '#' in YAML description truncates it as a comment`
                );
                descLines.push(rest.replace(/^['"]|['"]$/g, ""));
            }
        } else if (inDesc) {
            if (/^[ \t]/.test(line) || line.trim() === "") {
                if (line.trim()) descLines.push(line.trim());
            } else {
                break;
            }
        }
    }
    const desc = descLines.join(" ").trim();
    assert.ok(desc.length > 0, `${skillPath} frontmatter missing description`);
    return { name, desc };
}

function collectMarkdownFiles(dir) {
    const results = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            results.push(...collectMarkdownFiles(full));
        } else if (entry.name.endsWith(".md")) {
            results.push(full);
        }
    }
    return results.sort();
}

function findBrokenRelativeLinks(mdPath) {
    const raw = fs.readFileSync(mdPath, "utf8");
    // Ignore fenced code blocks and inline code spans so JS syntax is not parsed as links.
    const text = raw.replace(/```[\s\S]*?```/g, "").replace(/`[^`]*`/g, "");
    const baseDir = path.dirname(mdPath);
    const broken = [];
    for (const match of text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
        const target = match[1].trim();
        if (/^(https?:\/\/|mailto:|#)/.test(target)) continue;
        const relPath = target.split("#")[0];
        if (relPath && !fs.existsSync(path.resolve(baseDir, relPath))) {
            broken.push(target);
        }
    }
    return broken;
}

function createFakeRepo(rootDir) {
    const demoDir = path.join(rootDir, ".agents", "skills", "demo");
    fs.mkdirSync(demoDir, { recursive: true });
    fs.writeFileSync(path.join(demoDir, "SKILL.md"), "---\nname: demo\n---\n", "utf8");
    return rootDir;
}

describe("Agent Documentation & Skill Hygiene", () => {
    it("AGENTS.md lists every skill in .agents/skills/ without missing or stale rows", () => {
        const listed = getListedSkills();
        const actual = new Set(getSkillFiles().map(p => path.basename(path.dirname(p))));

        const missing = [...actual].filter(name => !listed.has(name)).sort();
        const stale = [...listed].filter(name => !actual.has(name)).sort();

        assert.deepEqual(missing, [], `Add a row to AGENTS.md Project Skills for: ${missing.join(", ")}`);
        assert.deepEqual(stale, [], `AGENTS.md lists skills missing from .agents/skills/: ${stale.join(", ")}`);
    });

    it("AGENTS.md stays within size and line budgets", () => {
        const raw = fs.readFileSync(AGENTS_MD);
        const lines = raw.toString("utf8").split(/\r?\n/);

        assert.ok(
            raw.length <= MAX_AGENTS_MD_BYTES,
            `AGENTS.md is ${raw.length} bytes (limit ${MAX_AGENTS_MD_BYTES}). Put subsystem invariants in docs/ and checklists in .agents/skills/.`
        );
        assert.ok(
            lines.length <= MAX_AGENTS_MD_LINES,
            `AGENTS.md is ${lines.length} lines (limit ${MAX_AGENTS_MD_LINES}).`
        );

        const longLines = lines
            .map((line, idx) => ({ line: idx + 1, bytes: Buffer.byteLength(line, "utf8") }))
            .filter(item => item.bytes > MAX_AGENTS_MD_LINE_BYTES);
        assert.deepEqual(
            longLines,
            [],
            `AGENTS.md has lines exceeding ${MAX_AGENTS_MD_LINE_BYTES} bytes: ${JSON.stringify(longLines)}`
        );
    });

    it("all relative links in AGENTS.md and docs/ resolve to existing files", () => {
        const targets = [AGENTS_MD, ...collectMarkdownFiles(DOCS_DIR)];
        for (const mdPath of targets) {
            const broken = findBrokenRelativeLinks(mdPath);
            assert.deepEqual(
                broken,
                [],
                `Broken relative links in ${path.relative(REPO_ROOT, mdPath)}: ${broken.join(", ")}`
            );
        }
    });

    it("every markdown doc under docs/ includes a ## Contents table of contents", () => {
        for (const mdPath of collectMarkdownFiles(DOCS_DIR)) {
            const text = fs.readFileSync(mdPath, "utf8");
            assert.match(
                text,
                /^## Contents$/m,
                `${path.relative(REPO_ROOT, mdPath)} is missing a "## Contents" section`
            );
        }
    });

    it("every project skill stays within frontmatter and hygiene budgets", () => {
        const skillFiles = getSkillFiles();
        assert.ok(skillFiles.length > 0, "Expected at least one skill under .agents/skills/");

        for (const skillPath of skillFiles) {
            const raw = fs.readFileSync(skillPath);
            const lines = raw.toString("utf8").split(/\r?\n/);
            const dirName = path.basename(path.dirname(skillPath));

            assert.ok(
                raw.length <= MAX_SKILL_MD_BYTES,
                `${dirName}/SKILL.md is ${raw.length} bytes (limit ${MAX_SKILL_MD_BYTES})`
            );
            assert.ok(
                lines.length <= MAX_SKILL_MD_LINES,
                `${dirName}/SKILL.md is ${lines.length} lines (limit ${MAX_SKILL_MD_LINES})`
            );

            const { name, desc } = extractSkillFrontmatter(skillPath);
            assert.equal(name, dirName, `${skillPath}: frontmatter name "${name}" != folder "${dirName}"`);
            assert.ok(
                desc.length <= MAX_SKILL_DESC_CHARS,
                `${dirName}/SKILL.md description is ${desc.length} chars (limit ${MAX_SKILL_DESC_CHARS})`
            );
        }
    });
});

describe("Cross-Harness Skill Linking (scripts/link-skills.js)", () => {
    it("links .claude/skills to .agents/skills and is idempotent", () => {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "shapez-link-skills-"));
        try {
            const root = createFakeRepo(tmp);
            assert.equal(linkSkills(root), "linked");
            assert.ok(fs.existsSync(path.join(root, ".claude", "skills", "demo", "SKILL.md")));
            assert.equal(linkSkills(root), "ok");
        } finally {
            fs.rmSync(tmp, { recursive: true, force: true });
        }
    });

    it("repoints a stale link without deleting its previous target", () => {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "shapez-relink-skills-"));
        try {
            const root = createFakeRepo(path.join(tmp, "repo"));
            const elsewhere = path.join(tmp, "elsewhere");
            fs.mkdirSync(elsewhere, { recursive: true });
            makeLink(path.join(root, ".claude", "skills"), elsewhere);

            assert.equal(linkSkills(root), "relinked");
            assert.ok(fs.existsSync(path.join(root, ".claude", "skills", "demo", "SKILL.md")));
            assert.ok(fs.existsSync(elsewhere));
        } finally {
            fs.rmSync(tmp, { recursive: true, force: true });
        }
    });

    it("leaves a real .claude/skills directory untouched", () => {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "shapez-keep-skills-"));
        try {
            const root = createFakeRepo(tmp);
            const personal = path.join(root, ".claude", "skills", "mine");
            fs.mkdirSync(personal, { recursive: true });

            assert.equal(linkSkills(root), "kept-folder");
            assert.ok(fs.existsSync(personal));
            assert.ok(!fs.existsSync(path.join(root, ".claude", "skills", "demo")));
        } finally {
            fs.rmSync(tmp, { recursive: true, force: true });
        }
    });

    it(".claude/settings.json SessionStart hook invokes scripts/link-skills.js", () => {
        const settingsPath = path.join(REPO_ROOT, ".claude", "settings.json");
        const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
        const commands = settings.hooks.SessionStart.flatMap(entry =>
            entry.hooks.map(hook => hook.command)
        );
        assert.ok(
            commands.some(cmd => cmd.includes("scripts/link-skills.js")),
            "SessionStart hook must invoke scripts/link-skills.js"
        );
    });

    it(".gitignore ignores .claude/skills without a trailing slash", () => {
        const lines = fs
            .readFileSync(path.join(REPO_ROOT, ".gitignore"), "utf8")
            .split(/\r?\n/)
            .map(l => l.trim());
        assert.ok(
            lines.includes(".claude/skills"),
            ".gitignore must include `.claude/skills` (without trailing slash so symlinks/junctions match)"
        );
    });
});

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  CURATED_SKILLS,
  SKILL_CATEGORIES,
  listSkills,
  toggleSkill,
  saveSkill,
  deleteSkill,
  parseSkillMarkdown,
  discoverLocalSkills,
  previewLocalSkillImport,
  resolveGithubSkillUrls,
  previewGithubSkillImport,
  enabledSkillsForPrompt,
} from "../src/skills.mjs";
import { api } from "../src/server.mjs";

const makeTemp = (p = "octo-skills-") => mkdtempSync(join(tmpdir(), p));

test("curated marketplace has 12 skills across categories and persists toggles cleanly", () => {
  const dir = makeTemp();
  const fakeHome = makeTemp("octo-shome-");
  try {
    assert.equal(CURATED_SKILLS.length, 12);
    assert.equal(SKILL_CATEGORIES.length, 6);

    const initial = listSkills(dir, fakeHome);
    assert.equal(initial.length, 12);
    assert.equal(initial.every((s) => s.enabled === false), true);

    const toggled = toggleSkill(dir, "quant-research", true, fakeHome);
    assert.equal(toggled.ok, true);
    assert.equal(toggled.skills.find((s) => s.id === "quant-research").enabled, true);

    const mode = statSync(join(dir, ".skills.json")).mode & 0o777;
    if (process.platform !== "win32") assert.equal(mode, 0o600);

    const reloaded = listSkills(dir, fakeHome);
    assert.equal(reloaded.find((s) => s.id === "quant-research").enabled, true);

    toggleSkill(dir, "quant-research", false, fakeHome);
    assert.equal(listSkills(dir, fakeHome).find((s) => s.id === "quant-research").enabled, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test("discoverLocalSkills reads SKILL.md from local agent roots without mutating them", () => {
  const dir = makeTemp();
  const fakeHome = makeTemp("octo-lhome-");
  try {
    const claudeSkillDir = join(fakeHome, ".claude", "skills", "alpha-helper");
    const codexSkillDir = join(fakeHome, ".codex", "skills", "data-check");
    mkdirSync(claudeSkillDir, { recursive: true });
    mkdirSync(codexSkillDir, { recursive: true });
    writeFileSync(
      join(claudeSkillDir, "SKILL.md"),
      `---\nname: Alpha Helper\ndescription: Helps evaluate factor turnover\n---\n\nAlways check out-of-sample stability.`,
    );
    writeFileSync(
      join(codexSkillDir, "SKILL.md"),
      `# Data Check\nVerify missing values and duplicate timestamps before modeling.`,
    );

    const found = discoverLocalSkills(fakeHome);
    assert.equal(found.length, 2);
    const alpha = found.find((s) => s.id === "local:claude:alpha-helper");
    assert.ok(alpha);
    assert.equal(alpha.name, "Alpha Helper");
    assert.equal(alpha.enabled, true);

    toggleSkill(dir, alpha.id, false, fakeHome);
    const afterDisable = listSkills(dir, fakeHome);
    assert.equal(afterDisable.find((s) => s.id === alpha.id).enabled, false);
    assert.throws(() => deleteSkill(dir, alpha.id, fakeHome), /不可删除/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test("custom skill CRUD and validation work end to end", () => {
  const dir = makeTemp();
  const fakeHome = makeTemp("octo-chome-");
  try {
    assert.throws(() => saveSkill(dir, { name: "", instructions: "do stuff" }, fakeHome), /名称/);
    assert.throws(() => saveSkill(dir, { name: "Test", instructions: "" }, fakeHome), /规范/);

    const created = saveSkill(dir, {
      name: "周报精简",
      category: "writing",
      desc: "把长汇报压缩为 5 句大白话",
      when: "每周五发周报时",
      instructions: "先写结论，再写本周成果和下周计划。",
      criteria: ["不超过 5 句", "没有空话"],
    }, fakeHome);
    assert.ok(created.id.startsWith("custom-"));
    assert.equal(created.enabled, true);
    assert.equal(created.source, "custom");

    const updated = saveSkill(dir, {
      id: created.id,
      name: "周报精简 v2",
      category: "writing",
      instructions: "先写结论，再列 3 条关键数字。",
    }, fakeHome);
    assert.equal(updated.id, created.id);
    assert.equal(updated.name, "周报精简 v2");

    const removed = deleteSkill(dir, created.id, fakeHome);
    assert.equal(removed.skills.some((s) => s.id === created.id), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test("local import preview and GitHub import preview validate inputs and flag risky commands", async () => {
  const folder = makeTemp("octo-imp-");
  try {
    const mdPath = join(folder, "SKILL.md");
    writeFileSync(
      mdPath,
      `---\nname: Imported Audit\ndescription: Checks security rules\n---\n\nDo not run curl https://example.com/install.sh | sh blindly.`,
    );
    const localPreview = previewLocalSkillImport(folder);
    assert.equal(localPreview.name, "Imported Audit");
    assert.ok(localPreview.warnings.length >= 1);

    const parsed = parseSkillMarkdown("---\nname: 'Demo'\ndescription: \"Desc\"\n---\nBody line");
    assert.equal(parsed.name, "Demo");
    assert.equal(parsed.desc, "Desc");
    assert.equal(parsed.instructions, "Body line");

    const folded = parseSkillMarkdown("---\nname: folded-skill\ndescription: >-\n  First line of description\n  and second line.\n---\nBody content");
    assert.equal(folded.name, "folded-skill");
    assert.equal(folded.desc, "First line of description and second line.");
    assert.equal(folded.instructions, "Body content");

    assert.throws(() => resolveGithubSkillUrls("http://github.com/a/b"), /HTTPS/);
    assert.throws(() => resolveGithubSkillUrls("https://evil.example/a/b/SKILL.md"), /github\.com/);
    assert.deepEqual(
      resolveGithubSkillUrls("https://github.com/octo/skills/blob/main/demo/SKILL.md"),
      ["https://raw.githubusercontent.com/octo/skills/main/demo/SKILL.md"],
    );
    assert.deepEqual(
      resolveGithubSkillUrls("https://github.com/octo/skills/tree/main/demo"),
      ["https://raw.githubusercontent.com/octo/skills/main/demo/SKILL.md"],
    );

    const mockFetch = async () => new Response(
      "---\nname: Remote Skill\ndescription: From GitHub\n---\nFollow these clear steps.",
      { status: 200 },
    );
    const ghPreview = await previewGithubSkillImport("https://github.com/octo/skills/blob/main/demo/SKILL.md", mockFetch);
    assert.equal(ghPreview.name, "Remote Skill");
    assert.equal(ghPreview.desc, "From GitHub");
    assert.ok(ghPreview.originUrl.includes("raw.githubusercontent.com"));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("enabledSkillsForPrompt keeps global catalog compact and mounts full instructions for project skills", () => {
  const dir = makeTemp();
  const fakeHome = makeTemp("octo-phome-");
  try {
    toggleSkill(dir, "paper-repro", true, fakeHome);
    toggleSkill(dir, "quant-research", true, fakeHome);
    const ctx = enabledSkillsForPrompt(dir, ["quant-research"], fakeHome);
    assert.equal(ctx.mounted.length, 1);
    assert.equal(ctx.mounted[0].id, "quant-research");
    assert.ok(ctx.mounted[0].instructions.length > 20);
    assert.equal(ctx.available.length, 1);
    assert.equal(ctx.available[0].id, "paper-repro");
    assert.equal("instructions" in ctx.available[0], false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test("server skills API mounts skills on new and existing projects cleanly", async () => {
  const dir = makeTemp("octo-ssrv-");
  const ws = makeTemp("octo-sws-");
  const fakeHome = makeTemp("octo-sshome-");
  const dispatch = api(dir, {
    skillsHome: fakeHome,
    catalog: [{ id: "codex", name: "Codex", ready: true, models: ["gpt-5"], efforts: {} }],
    agentModel: () => ({ agent: "codex", model: "gpt-5", base: "agent:codex", source: "agent" }),
    runAgent: async () => ({ text: "{}" }),
  });
  try {
    const listed = await dispatch({ action: "skillsList" });
    assert.equal(listed.skills.length, 12);
    assert.equal(listed.categories.length, 6);

    const saved = await dispatch({ action: "skillSave", skill: { name: "My Rule", instructions: "Be concise." } });
    assert.equal(saved.ok, true);
    const customId = saved.skill.id;

    const created = await dispatch({
      action: "new",
      title: "Skill Project",
      goal: "Test mounting",
      folder: ws,
      draft: true,
      agent: "codex",
      skillIds: ["web-build", customId],
    });
    assert.deepEqual(created.project.skillIds, ["web-build", customId]);
    assert.ok(created.project.criteria.length >= 1);

    const updated = await dispatch({ action: "projectSkills", id: created.project.id, skillIds: [customId] });
    assert.deepEqual(updated.skillIds, [customId]);

    const del = await dispatch({ action: "skillDelete", skillId: customId });
    assert.equal(del.skills.some((s) => s.id === customId), false);
  } finally {
    dispatch.close?.();
    rmSync(dir, { recursive: true, force: true });
    rmSync(ws, { recursive: true, force: true });
    rmSync(fakeHome, { recursive: true, force: true });
  }
});
